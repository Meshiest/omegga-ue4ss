import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { bridgeAddress } from './bridge';
import { Elf } from './elf';
import type { Log } from './log';
import { Pe } from './pe';
import {
  formatReport,
  type SymbolReport,
  usable,
  usablePe,
  verifyPeSignatures,
  verifySignatures,
  writeSignatures,
} from './verify';
import { checkRuntime } from './runtime';
import { type Binaries, hostPlatform, type RuntimePlatform } from './runtime-keys';
import { checkDelegateVTable, checkVTables, parseVTableLayout, parseVTableOffsets, type VTableCheck } from './vtables';

export interface PrepareOptions {
  /** omegga's data directory */
  dataDir: string;
  /** this plugin's directory */
  pluginDir: string;
  /** the game binary omegga will launch, when it can tell */
  gameBinary: string | null;
  /** where the game binary lives (omegga's getGameBinaryDir); its directory by default */
  gameBinaryDir?: string | null;
  /** mod folders of other plugins to load as well (see Ue4ssPlugin.pluginModDirs) */
  extraModDirs?: string[];
  /** the system the game runs on; this machine's by default */
  platform?: RuntimePlatform;
  log: Log;
}

export interface PrepareResult {
  ready: boolean;
  reason: string;
  reports: SymbolReport[];
  vtables: VTableCheck[];
}

/** Signature results by symbol, for checks that build on them. */
export function addresses(reports: SymbolReport[]) {
  const out: Record<string, number | undefined> = {};
  for (const r of reports) if (r.status !== 'unresolved' && r.status !== 'conflict') out[r.symbol] = r.address;
  return out;
}

/** Where everything UE4SS reads and writes at run time lives. */
export const ue4ssDir = (dataDir: string) => path.join(dataDir, 'UE4SS');

/**
 * The UE4SS natives the game's Luau may call (docs/luau.md): the plugin's
 * `luau-natives` setting, one name a line. BrickadiaBridge reads it from
 * OMEGGA_UE4SS_DIR and again whenever it changes; without it, none.
 */
export const luauNativesFile = (dataDir: string) => path.join(ue4ssDir(dataDir), 'luau-natives.txt');

/** The names in a `luau-natives` setting: trimmed, without blanks or repeats, sorted. */
export function luauNativeNames(setting: unknown): string[] {
  if (!Array.isArray(setting)) return [];
  const names = setting.filter((n): n is string => typeof n === 'string').map(n => n.trim());
  return [...new Set(names.filter(n => n && !/[\r\n]/.test(n)))].sort();
}

/**
 * Writes the list for the bridge, every time: a name taken off the setting
 * stops working, in a running game too.
 */
export function writeLuauNatives(dataDir: string, names: string[]) {
  const file = luauNativesFile(dataDir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, names.map(n => `${n}\n`).join(''));
}

/**
 * Which omegga plugin ships each UE4SS mod, one `<ModName>\t<plugin>` a line.
 * BrickadiaBridge names a native such a mod exposes `<plugin>:<name>` and lets
 * the game's Luau call it without the `luau-natives` setting (docs/luau.md).
 */
export const luauPluginModsFile = (dataDir: string) => path.join(ue4ssDir(dataDir), 'luau-plugin-mods.txt');

/** A plugin's `mods/` folder of UE4SS mods. */
export interface PluginModDir {
  /** the plugin's omegga name */
  plugin: string;
  dir: string;
}

/** The UE4SS mods in a mods folder, named as UE4SS names them (the folder's stem). */
export function ue4ssModNames(dir: string): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter(e => e.isDirectory() && ['Scripts', 'scripts', 'dlls'].some(sub => fs.existsSync(path.join(dir, e.name, sub))))
    .map(e => path.parse(e.name).name)
    .filter(name => name.toLowerCase() !== 'shared');
}

/**
 * Mod name -> the plugin that ships it. A mod name two plugins ship gets
 * neither (UE4SS loads only one of them, and the bridge can't tell which), and
 * names the file can't hold are left out; both with a warning.
 */
export function luauPluginMods(plugins: PluginModDir[], warn: (...args: unknown[]) => void): Map<string, string> {
  const owners = new Map<string, Set<string>>();
  for (const { plugin, dir } of plugins) {
    const mods = ue4ssModNames(dir);
    if (!mods.length) continue;
    if (!plugin.trim() || /[:\t\r\n]/.test(plugin)) {
      warn(`plugin ${JSON.stringify(plugin)} ships UE4SS mods, but its name can't be a native namespace, so their natives need the luau-natives setting`);
      continue;
    }
    for (const mod of mods) {
      if (/[\t\r\n]/.test(mod)) continue;
      owners.set(mod, (owners.get(mod) ?? new Set()).add(plugin.trim()));
    }
  }
  const out = new Map<string, string>();
  for (const [mod, plugins] of [...owners].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (plugins.size === 1) out.set(mod, [...plugins][0]);
    else
      warn(
        `plugins ${[...plugins].sort().join(', ')} all ship a UE4SS mod named ${mod}, so its natives get no plugin namespace and need the luau-natives setting`,
      );
  }
  return out;
}

/** Writes the map for the bridge, every time, like the natives list. */
export function writeLuauPluginMods(dataDir: string, mods: Map<string, string>) {
  const file = luauPluginModsFile(dataDir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, [...mods].map(([mod, plugin]) => `${mod}\t${plugin}\n`).join(''));
}

/** Where the BrickadiaBridge C++ mod listens (doc.json passes it as OMEGGA_UE4SS_SOCKET). */
export const socketPath = (dataDir: string) => path.join(ue4ssDir(dataDir), 'bridge.sock');

/**
 * The environment doc.json's `launch.env` gives the game, expanded the way
 * omegga does it: `${pluginDir}` and `${dataDir}` replaced as plain text, so
 * `${dataDir}/UE4SS` keeps its `/` even on Windows. Empty when doc.json has none.
 */
export function launchEnv(pluginDir: string, dataDir: string): Record<string, string> {
  let env: unknown;
  try {
    env = JSON.parse(fs.readFileSync(path.join(pluginDir, 'doc.json'), 'utf8'))?.launch?.env;
  } catch {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(env ?? {}))
    if (typeof value === 'string')
      out[key] = value.split('${pluginDir}').join(path.resolve(pluginDir)).split('${dataDir}').join(dataDir);
  return out;
}

/**
 * Where the plugin reaches the BrickadiaBridge mod: the socket file on Linux;
 * on Windows the named pipe the mod derives from the same OMEGGA_UE4SS_SOCKET
 * value the game gets (see bridgeAddress).
 */
export function bridgeEndpoint(pluginDir: string, dataDir: string, platform: RuntimePlatform = hostPlatform()) {
  if (platform === 'linux') return socketPath(dataDir);
  return bridgeAddress(launchEnv(pluginDir, dataDir).OMEGGA_UE4SS_SOCKET ?? socketPath(dataDir), 'win32');
}

/**
 * Where UE4SS's GenerateLuaTypes() writes its LuaLS annotations for every loaded
 * class. The generator first deletes every .lua file here, so nothing else may
 * live in it.
 */
export const gameTypesDir = (dataDir: string) => path.join(ue4ssDir(dataDir), 'Mods', 'shared', 'types');

/** Names the game binary the generated types were made from. */
export const gameTypesStamp = (dataDir: string) => path.join(gameTypesDir(dataDir), '.binary');

/**
 * data/Mods/.luarc.json for Lua Language Server, so opening data/Mods in an
 * editor completes this plugin's API and every game class. Written only when
 * absent: an owner's own settings win, and they can delete it to get it back.
 */
export function writeEditorConfig(dataDir: string, pluginDir: string) {
  const file = path.join(dataDir, 'Mods', '.luarc.json');
  if (fs.existsSync(file)) return false;
  const config = {
    'runtime.version': 'Lua 5.4',
    // require("omegga.brickadia") resolves through shared/ in game too
    'runtime.path': ['?.lua', '?/init.lua', 'shared/?.lua', 'shared/?/?.lua'],
    'workspace.library': [path.join(pluginDir, 'types'), gameTypesDir(dataDir)],
    // the generated Engine.lua and Brickadia.lua are about 1 MB each, over the
    // default 500 KB at which LuaLS skips a file
    'workspace.preloadFileSize': 4096,
  };
  writeAtomic(file, `${JSON.stringify(config, null, 2)}\n`);
  return true;
}

/**
 * Longest socket path the mod can bind: sun_path holds 107 bytes, and the mod
 * binds `<path>.tmp-<pid>` first (pids are at most 7 digits) before renaming.
 */
export const SOCKET_PATH_MAX = 107 - '.tmp-'.length - 7;

/**
 * Identity of a game binary for the ready marker. launch.sh recomputes the same
 * string with readlink/stat, so a Steam update between prepare and launch makes
 * them differ and the game starts without UE4SS instead of with stale addresses.
 */
export function binaryIdentity(binary: string) {
  const real = fs.realpathSync(binary);
  const st = fs.statSync(real);
  return `${real} ${st.size} ${Math.floor(st.mtimeMs / 1000)}`;
}

/**
 * Replace `dest` atomically. The running game maps the UE4SS library and the
 * bridge mod; overwriting them in place would change code under it, while a
 * rename leaves the old inode alive until the process exits.
 */
function install(src: string, dest: string, mode?: number) {
  const s = fs.statSync(src);
  if (fs.existsSync(dest)) {
    const d = fs.statSync(dest);
    if (d.size === s.size && d.mtimeMs === s.mtimeMs) return;
  }
  const tmp = `${dest}.tmp-${process.pid}`;
  fs.copyFileSync(src, tmp);
  fs.utimesSync(tmp, s.atime, s.mtime);
  if (mode !== undefined) fs.chmodSync(tmp, mode);
  fs.renameSync(tmp, dest);
}

/** Windows refuses to delete a DLL a process has loaded, with one of these. */
const inUse = (e: unknown) => ['EPERM', 'EBUSY'].includes((e as NodeJS.ErrnoException).code ?? '');

const sha256 = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

export type BinaryInstall = 'same' | 'installed' | 'in use';

/**
 * Put a DLL in place on Windows. A loaded DLL can't be deleted or renamed
 * over, and moving it aside would swap it under a server that loads it next
 * while another still runs the old one. So the new file is written beside the
 * old, the old one is deleted, and only then is the new one renamed into the
 * free name. When the old one is loaded, it stays and the result is `in use`.
 * `remove` is fs.unlinkSync, replaceable for tests.
 */
export function installBinary(src: string, dest: string, remove: (file: string) => void = fs.unlinkSync): BinaryInstall {
  removeLeftovers(dest);
  const exists = fs.existsSync(dest);
  if (exists && fs.statSync(dest).size === fs.statSync(src).size && sha256(dest) === sha256(src)) return 'same';
  const next = `${dest}.new-${process.pid}`;
  fs.copyFileSync(src, next);
  if (exists && removeBinary(dest, remove) === 'in use') {
    fs.rmSync(next, { force: true });
    return 'in use';
  }
  fs.renameSync(next, dest);
  return 'installed';
}

/** Delete a DLL unless a process has it loaded. */
export function removeBinary(file: string, remove: (file: string) => void = fs.unlinkSync): 'absent' | 'removed' | 'in use' {
  if (!fs.existsSync(file)) return 'absent';
  try {
    remove(file);
    return 'removed';
  } catch (e) {
    if (inUse(e)) return 'in use';
    throw e;
  }
}

/** `<dest>.new-<pid>` files a prepare that was stopped halfway left behind. */
function removeLeftovers(dest: string) {
  const base = `${path.basename(dest)}.new-`;
  let names: string[];
  try {
    names = fs.readdirSync(path.dirname(dest));
  } catch {
    return;
  }
  for (const n of names) {
    if (!n.startsWith(base) || !/^\d+$/.test(n.slice(base.length))) continue;
    try {
      fs.unlinkSync(path.join(path.dirname(dest), n));
    } catch {
      // another prepare is writing it right now
    }
  }
}

/**
 * Make `link` a link to directory `target`: a symlink on Linux, a junction on
 * Windows, where a directory symlink needs admin rights or developer mode and a
 * junction doesn't. Whatever is at `link` is replaced: it is generated, an
 * older copy or link of the same files.
 */
export function linkDir(target: string, link: string, platform: RuntimePlatform = hostPlatform()) {
  const current = fs.lstatSync(link, { throwIfNoEntry: false });
  if (current?.isSymbolicLink() && path.resolve(fs.readlinkSync(link)) === path.resolve(target)) return;
  if (current?.isSymbolicLink()) fs.unlinkSync(link);
  else if (current) fs.rmSync(link, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(link), { recursive: true });
  fs.symlinkSync(platform === 'win64' ? path.resolve(target) : target, link, platform === 'win64' ? 'junction' : 'dir');
}

function writeAtomic(dest: string, text: string) {
  const tmp = `${dest}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, dest);
}

/**
 * UE4SS-settings.ini from the shipped template, with the mod folders pointed at
 * omegga's data/Mods (the server owner's mods) plus this plugin's mods/.
 */
function settings(template: string, dataDir: string, modDirs: string[]) {
  const lines = template.split(/\r?\n/);
  const at = lines.findIndex(l => /^\s*ModsFolderPath\s*=/.test(l));
  if (at < 0) throw new Error('settings template has no ModsFolderPath line');
  lines[at] = `ModsFolderPath = ${path.join(dataDir, 'Mods')}`;
  lines.splice(at + 1, 0, ...modDirs.map(d => `+ModsFolderPaths = ${d}`));
  return lines.join('\n');
}

/** Where the shipped signatures, layouts and settings template for a platform are. */
export const overlayDir = (pluginDir: string, platform: RuntimePlatform) =>
  platform === 'win64' ? path.join(pluginDir, 'overlay', 'windows') : path.join(pluginDir, 'overlay');

/**
 * Build data/UE4SS for the coming launch. Never throws for an unusable setup:
 * it reports why and clears the ready marker, and the game then starts
 * without UE4SS (launch.sh on Linux; on Windows data/UE4SS has no UE4SS.dll).
 */
export async function prepare(opts: PrepareOptions): Promise<PrepareResult> {
  const platform = opts.platform ?? hostPlatform();
  const dir = ue4ssDir(opts.dataDir);
  const marker = path.join(dir, 'ready');
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(opts.dataDir, 'Mods'), { recursive: true });
  fs.rmSync(marker, { force: true });
  // left by older versions, whose launch.sh added the crash reporter switch
  fs.rmSync(path.join(dir, 'build-cl'), { force: true });
  // on Windows the proxy loads UE4SS whenever this file exists, so it only
  // comes back once everything below checked out. The running game keeps it
  // when the plugin is reloaded into it; the next start prepares again first
  const loaded = platform === 'win64' && removeBinary(path.join(dir, 'UE4SS.dll')) === 'in use';

  const fail = (reason: string, reports: SymbolReport[] = [], vtables: VTableCheck[] = []): PrepareResult => {
    if (loaded) opts.log.warn('The running game has data/UE4SS/UE4SS.dll loaded; the next start runs prepare again first');
    return { ready: false, reason, reports, vtables };
  };

  if (!opts.gameBinary || !fs.existsSync(opts.gameBinary))
    return fail('omegga could not tell which game binary it will launch');

  let runtime: Binaries<string>;
  try {
    runtime = checkRuntime(opts.pluginDir, opts.log, platform);
  } catch (e) {
    return fail((e as Error).message);
  }

  if (platform === 'win64') return prepareWindows(opts, runtime, fail);

  const overlay = overlayDir(opts.pluginDir, platform);
  install(runtime.ue4ss, path.join(dir, path.basename(runtime.ue4ss)), 0o755);
  install(path.join(opts.pluginDir, 'bin', 'run_ue4ss.sh'), path.join(dir, 'run_ue4ss.sh'), 0o755);
  for (const f of ['MemberVariableLayout.ini', 'VTableLayout.ini', 'VTableOffsets.linux.ini'])
    install(path.join(overlay, f), path.join(dir, f));
  writeSettings(opts, overlay);
  linkShared(opts, platform);

  const dlls = path.join(opts.pluginDir, 'mods', 'BrickadiaBridge', 'dlls');
  fs.mkdirSync(dlls, { recursive: true });
  install(runtime.mod, path.join(dlls, path.basename(runtime.mod)), 0o755);

  const identity = binaryIdentity(opts.gameBinary);
  const elf = new Elf(opts.gameBinary);
  const reports = verifySignatures(elf, path.join(overlay, 'UE4SS_Signatures'));
  writeSignatures(reports, path.join(overlay, 'UE4SS_Signatures'), path.join(dir, 'UE4SS_Signatures'));
  const vtables = checkVTables(
    elf,
    parseVTableOffsets(fs.readFileSync(path.join(overlay, 'VTableOffsets.linux.ini'), 'utf8')),
    addresses(reports),
  );
  vtables.push(checkDelegateVTable(elf, parseVTableLayout(fs.readFileSync(path.join(overlay, 'VTableLayout.ini'), 'utf8'))));
  const vtableText = vtables.map(v => `${v.ok ? 'verified' : 'FAILED  '}   ${v.name.padEnd(32)} 0x${v.offset.toString(16).padEnd(10)} ${v.note}`);
  fs.writeFileSync(path.join(dir, 'signatures.txt'), `${identity}\n${formatReport(reports)}\n${vtableText.join('\n')}\n`);

  if (writeEditorConfig(opts.dataDir, opts.pluginDir)) opts.log.info('Wrote data/Mods/.luarc.json for Lua editor completion');

  if (!usable(reports)) return fail('a required signature is unresolved (see data/UE4SS/signatures.txt)', reports, vtables);
  if (vtables.length < 5 || vtables.some(v => !v.ok))
    return fail('a vtable offset does not match this binary (see data/UE4SS/signatures.txt)', reports, vtables);
  fs.writeFileSync(marker, identity);
  return { ready: true, reason: 'ready', reports, vtables };
}

function writeSettings(opts: PrepareOptions, overlay: string) {
  writeAtomic(
    path.join(ue4ssDir(opts.dataDir), 'UE4SS-settings.ini'),
    settings(fs.readFileSync(path.join(overlay, 'UE4SS-settings.ini'), 'utf8'), opts.dataDir, [
      path.join(opts.pluginDir, 'mods'),
      ...(opts.extraModDirs ?? []),
    ]),
  );
}

// shared Lua libraries for every mod: require("omegga"), require("omegga.brickadia")
// resolve through UE4SS's `<mods>/shared/?/?.lua` and `shared/?.lua` paths. A
// link rather than a copy, so the game always runs the plugin's own Lua: an edit
// or update is live after a BR_RELOAD, and nothing stale is left behind
function linkShared(opts: PrepareOptions, platform: RuntimePlatform) {
  linkDir(path.join(opts.pluginDir, 'lua', 'omegga'), path.join(opts.dataDir, 'Mods', 'shared', 'omegga'), platform);
}

/**
 * The Windows half of prepare. The dwmapi.dll proxy next to the server exe
 * loads `$OMEGGA_UE4SS_DIR/UE4SS.dll` when that file exists, and nothing
 * otherwise; omegga spawns the exe itself, with no wrapper to check anything
 * at launch. So UE4SS.dll is the ready marker that counts: prepare removed it
 * at the start and puts it back last, only when the exe omegga is about to
 * launch checked out. The `ready` file records which exe that was.
 */
async function prepareWindows(
  opts: PrepareOptions,
  runtime: Binaries<string>,
  fail: (reason: string, reports?: SymbolReport[]) => PrepareResult,
): Promise<PrepareResult> {
  const dir = ue4ssDir(opts.dataDir);
  const overlay = overlayDir(opts.pluginDir, 'win64');
  const gameDir = opts.gameBinaryDir ?? path.dirname(opts.gameBinary!);
  const kept = (file: string) =>
    opts.log.warn(`${file} differs from this plugin's, but a running game has it loaded, so it stays as it is for now`);

  for (const f of ['MemberVariableLayout.ini', 'VTableLayout.ini']) install(path.join(overlay, f), path.join(dir, f));
  writeSettings(opts, overlay);
  linkShared(opts, 'win64');
  // BR.config writes into this folder, and on Windows its Lua has no mkdir
  const configDir = launchEnv(opts.pluginDir, opts.dataDir).OMEGGA_UE4SS_CONFIG;
  if (configDir) fs.mkdirSync(configDir, { recursive: true });

  const dlls = path.join(opts.pluginDir, 'mods', 'BrickadiaBridge', 'dlls');
  fs.mkdirSync(dlls, { recursive: true });
  if (installBinary(runtime.mod, path.join(dlls, path.basename(runtime.mod))) === 'in use') kept(path.join(dlls, path.basename(runtime.mod)));

  // the proxy goes into the game install, shared by every server started from
  // it; each of them loads it, and without OMEGGA_UE4SS_DIR it does nothing
  const proxy = path.join(gameDir, 'dwmapi.dll');
  try {
    if (installBinary(runtime.proxy!, proxy) === 'in use')
      kept(`${proxy} (the UE4SS loader every server of this install loads)`);
  } catch (e) {
    if (!fs.existsSync(proxy)) return fail(`could not put the UE4SS loader next to the game: ${(e as Error).message}`);
    opts.log.warn(`could not update the UE4SS loader next to the game: ${(e as Error).message}`);
  }

  const identity = binaryIdentity(opts.gameBinary!);
  let pe: Pe;
  try {
    pe = new Pe(opts.gameBinary!);
  } catch (e) {
    return fail((e as Error).message);
  }
  const sigDir = path.join(overlay, 'UE4SS_Signatures');
  const reports = verifyPeSignatures(pe, sigDir);
  writeSignatures(reports, sigDir, path.join(dir, 'UE4SS_Signatures'));
  fs.writeFileSync(
    path.join(dir, 'signatures.txt'),
    `${identity}\n(addresses are relative to the exe's base; the server loads it at a random one)\n${formatReport(reports)}\n`,
  );

  if (writeEditorConfig(opts.dataDir, opts.pluginDir)) opts.log.info('Wrote data/Mods/.luarc.json for Lua editor completion');

  if (!usablePe(reports)) {
    const failed = reports.filter(r => r.status !== 'verified').map(r => r.symbol);
    return fail(`${failed.join(', ')} need${failed.length === 1 ? 's' : ''} a new signature for this build (see data/UE4SS/signatures.txt)`, reports);
  }
  if (binaryIdentity(opts.gameBinary!) !== identity) return fail('the game binary changed while it was checked', reports);

  if (installBinary(runtime.ue4ss, path.join(dir, 'UE4SS.dll')) === 'in use') kept(path.join(dir, 'UE4SS.dll'));
  fs.writeFileSync(path.join(dir, 'ready'), identity);
  return { ready: true, reason: 'ready', reports, vtables: [] };
}
