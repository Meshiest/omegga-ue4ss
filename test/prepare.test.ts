import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  binaryIdentity,
  bridgeEndpoint,
  installBinary,
  launchEnv,
  linkDir,
  luauNativeNames,
  luauNativesFile,
  luauPluginMods,
  luauPluginModsFile,
  prepare,
  removeBinary,
  socketPath,
  writeLuauNatives,
  writeLuauPluginMods,
} from '../src/prepare';
import { bridgeAddress } from '../src/bridge';
import { buildPe } from './pe-fixture';
import { scratchDir } from './scratch';

const repo = path.join(__dirname, '..', '..');
const tmp = () => scratchDir('prep-');
const quiet = { info() {}, warn() {} };
const inUse = () => {
  throw Object.assign(new Error('resource busy or locked'), { code: 'EBUSY' });
};

const entry = (pattern: string) =>
  `function Register()\n    return "${pattern}"\nend\n\nfunction OnMatchFound(MatchAddress)\n    return MatchAddress\nend\n`;

/**
 * A plugin checkout with this repo's doc.json and Windows overlay, but
 * signatures that fit the synthetic exe, and a locally built runtime.
 */
function windowsSetup() {
  const root = tmp();
  const plugin = path.join(root, 'plugin');
  const overlay = path.join(plugin, 'overlay', 'windows');
  fs.mkdirSync(path.join(overlay, 'UE4SS_Signatures'), { recursive: true });
  fs.copyFileSync(path.join(repo, 'doc.json'), path.join(plugin, 'doc.json'));
  for (const f of ['UE4SS-settings.ini', 'MemberVariableLayout.ini', 'VTableLayout.ini'])
    fs.copyFileSync(path.join(repo, 'overlay', 'windows', f), path.join(overlay, f));
  fs.writeFileSync(path.join(overlay, 'UE4SS_Signatures', 'StaticConstructObject.lua'), entry('55 48 89 E5 AA BB'));
  fs.writeFileSync(path.join(overlay, 'UE4SS_Signatures', 'FName_Constructor.lua'), entry('41 57 99 88'));
  fs.mkdirSync(path.join(plugin, 'lua', 'omegga'), { recursive: true });
  fs.writeFileSync(path.join(plugin, 'lua', 'omegga', 'omegga.lua'), 'return {}\n');
  const runtime = path.join(plugin, 'runtime');
  fs.mkdirSync(path.join(runtime, 'BrickadiaBridge'), { recursive: true });
  fs.writeFileSync(path.join(runtime, '.local'), '');
  fs.writeFileSync(path.join(runtime, 'UE4SS.dll'), 'ue4ss v1');
  fs.writeFileSync(path.join(runtime, 'dwmapi.dll'), 'proxy v1');
  fs.writeFileSync(path.join(runtime, 'BrickadiaBridge', 'main.dll'), 'mod v1');

  const gameDir = path.join(root, 'Brickadia', 'Binaries', 'Win64');
  fs.mkdirSync(gameDir, { recursive: true });
  const exe = path.join(gameDir, 'BrickadiaServer-Win64-Shipping.exe');
  fs.writeFileSync(
    exe,
    buildPe(
      [
        [0x1000, '55 48 89 E5 AA BB C3'],
        [0x1040, '41 57 99 88 C3'],
      ],
      [
        { begin: 0x1000, end: 0x1007 },
        { begin: 0x1040, end: 0x1045 },
      ],
    ),
  );
  const data = path.join(root, 'data');
  const opts = { dataDir: data, pluginDir: plugin, gameBinary: exe, platform: 'win64' as const, log: quiet };
  return { root, plugin, overlay, runtime, gameDir, exe, data, opts };
}

test('Windows: a checked exe gets UE4SS.dll, the proxy next to it, the mod and the settings', async () => {
  const s = windowsSetup();
  const r = await prepare(s.opts);
  assert.equal(r.reason, 'ready');
  assert.ok(r.ready);
  const ue4ss = path.join(s.data, 'UE4SS');
  assert.equal(fs.readFileSync(path.join(ue4ssDir(s), 'UE4SS.dll'), 'utf8'), 'ue4ss v1');
  assert.equal(fs.readFileSync(path.join(ue4ss, 'ready'), 'utf8'), binaryIdentity(s.exe));
  assert.equal(fs.readFileSync(path.join(s.gameDir, 'dwmapi.dll'), 'utf8'), 'proxy v1');
  assert.equal(fs.readFileSync(path.join(s.plugin, 'mods', 'BrickadiaBridge', 'dlls', 'main.dll'), 'utf8'), 'mod v1');
  for (const f of ['MemberVariableLayout.ini', 'VTableLayout.ini', 'UE4SS_Signatures/StaticConstructObject.lua'])
    assert.ok(fs.existsSync(path.join(ue4ss, f)), f);
  assert.ok(!fs.existsSync(path.join(ue4ss, 'run_ue4ss.sh')));

  const settings = fs.readFileSync(path.join(ue4ss, 'UE4SS-settings.ini'), 'utf8');
  assert.match(settings, new RegExp(`^ModsFolderPath = ${escape(path.join(s.data, 'Mods'))}$`, 'm'));
  assert.match(settings, new RegExp(`^\\+ModsFolderPaths = ${escape(path.join(s.plugin, 'mods'))}$`, 'm'));
  assert.equal(fs.realpathSync(path.join(s.data, 'Mods', 'shared', 'omegga')), fs.realpathSync(path.join(s.plugin, 'lua', 'omegga')));
  // BR.config's folder, which Lua can't create on Windows
  assert.ok(fs.statSync(path.join(s.data, 'LuaConfig')).isDirectory());

  const report = fs.readFileSync(path.join(ue4ss, 'signatures.txt'), 'utf8');
  assert.match(report, /^verified\s+StaticConstructObject\s+0x1000\s+1 hit, a function entry$/m);

  // a second start with nothing changed is ready again
  assert.ok((await prepare(s.opts)).ready);
});

test('Windows: a signature that no longer matches starts the game without UE4SS, naming it', async () => {
  const s = windowsSetup();
  assert.ok((await prepare(s.opts)).ready);
  fs.writeFileSync(path.join(s.overlay, 'UE4SS_Signatures', 'FName_Constructor.lua'), entry('41 57 99 77'));
  const r = await prepare(s.opts);
  assert.ok(!r.ready);
  assert.match(r.reason, /^FName_Constructor needs a new signature/);
  assert.ok(!fs.existsSync(path.join(ue4ssDir(s), 'UE4SS.dll')), 'the proxy must find no UE4SS.dll');
  assert.ok(!fs.existsSync(path.join(ue4ssDir(s), 'ready')));
  const report = fs.readFileSync(path.join(ue4ssDir(s), 'signatures.txt'), 'utf8');
  assert.match(report, /^unresolved\s+FName_Constructor\s+-\s+needs a new signature: the AOB has no match$/m);
});

test('Windows: without the runtime, or with an exe that is not PE, UE4SS stays off', async () => {
  const s = windowsSetup();
  assert.ok((await prepare(s.opts)).ready);
  fs.rmSync(path.join(s.runtime, 'UE4SS.dll'));
  const r = await prepare(s.opts);
  assert.ok(!r.ready);
  assert.match(r.reason, /runtime\/ lacks .*UE4SS\.dll.*native\/build\.ps1/);
  assert.ok(!fs.existsSync(path.join(ue4ssDir(s), 'UE4SS.dll')));

  const t = windowsSetup();
  fs.writeFileSync(t.exe, '#!/bin/sh\n');
  const bad = await prepare(t.opts);
  assert.ok(!bad.ready);
  assert.match(bad.reason, /not a Windows executable/);
  assert.ok(!fs.existsSync(path.join(ue4ssDir(t), 'UE4SS.dll')));
});

test('a DLL is swapped only when no process has the old one loaded', () => {
  const dir = tmp();
  const src = path.join(dir, 'src.dll');
  const dest = path.join(dir, 'dwmapi.dll');
  fs.writeFileSync(src, 'v2');
  assert.equal(installBinary(src, dest), 'installed');
  assert.equal(installBinary(src, dest, inUse), 'same', 'the same bytes need no swap');

  fs.writeFileSync(src, 'v3');
  fs.writeFileSync(`${dest}.new-4242`, 'left by a prepare that stopped');
  assert.equal(installBinary(src, dest, inUse), 'in use');
  assert.equal(fs.readFileSync(dest, 'utf8'), 'v2', 'a loaded DLL stays as it is');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['dwmapi.dll', 'src.dll']);

  assert.equal(installBinary(src, dest), 'installed');
  assert.equal(fs.readFileSync(dest, 'utf8'), 'v3');

  assert.equal(removeBinary(dest, inUse), 'in use');
  assert.equal(removeBinary(dest), 'removed');
  assert.equal(removeBinary(dest), 'absent');
  assert.throws(() =>
    removeBinary(src, () => {
      throw Object.assign(new Error('no'), { code: 'EIO' });
    }),
  );
});

for (const platform of ['linux', 'win64'] as const) {
  test(`${platform}: the shared Lua link is made, kept, and replaces a stale copy`, () => {
    const dir = tmp();
    const target = path.join(dir, 'lua');
    fs.mkdirSync(target);
    fs.writeFileSync(path.join(target, 'a.lua'), '');
    const link = path.join(dir, 'Mods', 'shared', 'omegga');
    fs.mkdirSync(link, { recursive: true });
    fs.writeFileSync(path.join(link, 'stale.lua'), '');
    linkDir(target, link, platform);
    assert.ok(fs.lstatSync(link).isSymbolicLink());
    assert.deepEqual(fs.readdirSync(link), ['a.lua']);
    linkDir(target, link, platform);
    assert.deepEqual(fs.readdirSync(link), ['a.lua']);
    const other = path.join(dir, 'lua2');
    fs.mkdirSync(other);
    linkDir(other, link, platform);
    assert.deepEqual(fs.readdirSync(link), []);
    assert.deepEqual(fs.readdirSync(target), ['a.lua'], 'relinking leaves the old target alone');
  });
}

test("doc.json's launch env expands like omegga's: placeholders as plain text", () => {
  const env = launchEnv(repo, String.raw`C:\srv\data`);
  assert.equal(env.OMEGGA_UE4SS_DIR, String.raw`C:\srv\data/UE4SS`);
  assert.equal(env.OMEGGA_UE4SS_SOCKET, String.raw`C:\srv\data/UE4SS/bridge.sock`);
  assert.equal(env.OMEGGA_UE4SS_CONFIG, String.raw`C:\srv\data/LuaConfig`);
  assert.deepEqual(launchEnv(tmp(), 'x'), {});
});

test('no UE4SS native is open to the game by default, and the list is rewritten every time', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(repo, 'doc.json'), 'utf8'));
  assert.deepEqual(doc.config['luau-natives'].default, []);
  assert.deepEqual(luauNativeNames(undefined), []);
  assert.deepEqual(luauNativeNames('add'), []);
  assert.deepEqual(luauNativeNames([' ping ', 'add', '', 'ping', 3, 'a\nb']), ['add', 'ping']);

  const data = tmp();
  // the bridge reads the file from OMEGGA_UE4SS_DIR
  assert.equal(path.dirname(luauNativesFile(data)), path.resolve(launchEnv(repo, data).OMEGGA_UE4SS_DIR));
  writeLuauNatives(data, ['add', 'ping']);
  assert.equal(fs.readFileSync(luauNativesFile(data), 'utf8'), 'add\nping\n');
  writeLuauNatives(data, []);
  assert.equal(fs.readFileSync(luauNativesFile(data), 'utf8'), '');
});

/** A plugin's mods/ folder holding Lua mods (Scripts/) and C++ mods (dlls/). */
function pluginModsDir(root: string, plugin: string, mods: Record<string, 'Scripts' | 'dlls'>) {
  const dir = path.join(root, plugin, 'mods');
  for (const [mod, sub] of Object.entries(mods)) fs.mkdirSync(path.join(dir, mod, sub), { recursive: true });
  return dir;
}

test("each plugin's UE4SS mods get the plugin's name as their native namespace", () => {
  const root = tmp();
  const warnings: string[] = [];
  const map = luauPluginMods(
    [
      { plugin: 'ue4ss-luau-natives', dir: pluginModsDir(root, 'a', { LuauNatives: 'Scripts', Helper: 'dlls' }) },
      { plugin: 'other-plugin', dir: pluginModsDir(root, 'b', { Zeta: 'Scripts', 'Dotted.v2': 'Scripts', shared: 'Scripts' }) },
    ],
    (...args) => warnings.push(args.join(' ')),
  );
  // named as UE4SS names mods (the folder's stem); shared/ is not a mod; sorted
  assert.deepEqual(
    [...map],
    [
      ['Dotted', 'other-plugin'],
      ['Helper', 'ue4ss-luau-natives'],
      ['LuauNatives', 'ue4ss-luau-natives'],
      ['Zeta', 'other-plugin'],
    ],
  );
  assert.deepEqual(warnings, []);

  // the bridge reads it from OMEGGA_UE4SS_DIR, next to the natives list
  const data = tmp();
  assert.equal(path.dirname(luauPluginModsFile(data)), path.dirname(luauNativesFile(data)));
  writeLuauPluginMods(data, map);
  assert.equal(
    fs.readFileSync(luauPluginModsFile(data), 'utf8'),
    'Dotted\tother-plugin\nHelper\tue4ss-luau-natives\nLuauNatives\tue4ss-luau-natives\nZeta\tother-plugin\n',
  );
  writeLuauPluginMods(data, new Map());
  assert.equal(fs.readFileSync(luauPluginModsFile(data), 'utf8'), '');
});

test('a mod name two plugins ship gets no namespace, with a warning', () => {
  const root = tmp();
  const warnings: string[] = [];
  const map = luauPluginMods(
    [
      { plugin: 'first', dir: pluginModsDir(root, 'a', { Common: 'Scripts', OnlyFirst: 'Scripts' }) },
      { plugin: 'second', dir: pluginModsDir(root, 'b', { Common: 'dlls' }) },
      { plugin: 'third', dir: pluginModsDir(root, 'c', { Common: 'Scripts' }) },
    ],
    (...args) => warnings.push(args.join(' ')),
  );
  assert.deepEqual([...map], [['OnlyFirst', 'first']]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /first, second, third .*Common.*luau-natives/);
});

test("a plugin whose name can't be a namespace gets none, and an empty folder is skipped", () => {
  const root = tmp();
  const warnings: string[] = [];
  const empty = path.join(root, 'empty', 'mods');
  fs.mkdirSync(path.join(empty, 'NotAMod'), { recursive: true });
  const map = luauPluginMods(
    [
      { plugin: 'bad:name', dir: pluginModsDir(root, 'a', { Colon: 'Scripts' }) },
      { plugin: 'tab\tname', dir: pluginModsDir(root, 'b', { Tab: 'Scripts' }) },
      { plugin: ' ', dir: pluginModsDir(root, 'c', { Blank: 'Scripts' }) },
      { plugin: 'fine', dir: empty },
      { plugin: 'gone', dir: path.join(root, 'missing', 'mods') },
    ],
    (...args) => warnings.push(args.join(' ')),
  );
  assert.deepEqual([...map], []);
  assert.equal(warnings.length, 3);
  for (const w of warnings) assert.match(w, /namespace/);
});

test('the bridge is the socket file on Linux and the pipe of the env value on Windows', () => {
  assert.equal(bridgeEndpoint(repo, '/srv/data', 'linux'), socketPath('/srv/data'));
  assert.equal(bridgeEndpoint(repo, String.raw`C:\srv\data`, 'win64'), bridgeAddress(String.raw`C:\srv\data/UE4SS/bridge.sock`, 'win32'));
});

test('doc.json runs launch.sh on Linux only, and plugin.json allows both systems', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(repo, 'doc.json'), 'utf8'));
  assert.deepEqual(doc.launch.wrapper, { linux: 'bin/launch.sh' });
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(repo, 'plugin.json'), 'utf8')).os, ['linux', 'windows']);
});

test('the Windows settings template is headless', () => {
  const text = fs.readFileSync(path.join(repo, 'overlay', 'windows', 'UE4SS-settings.ini'), 'utf8');
  const value = (key: string) => text.match(new RegExp(`^${key}\\s*=\\s*(\\S*)`, 'm'))?.[1];
  for (const key of [
    'ConsoleEnabled',
    'GuiConsoleEnabled',
    'GuiConsoleVisible',
    'HookGameViewportClientTick',
    'EnableHotReloadSystem',
    'EnableDumping',
  ])
    assert.equal(value(key), '0', key);
  assert.equal(value('MinorVersion'), '9');
});

function ue4ssDir(s: { data: string }) {
  return path.join(s.data, 'UE4SS');
}

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
