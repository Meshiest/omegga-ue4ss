import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Shared by the plugin (the start-time check, src/runtime.ts) and the tools that
// fetch and publish the binaries (tools/fetch-runtime.ts, tools/runtime-keys.ts).
// The tools run this file with Node's type stripping, so it must import no other
// module of this repo and use only erasable TypeScript.

/**
 * Content keys for the native binaries, so a checkout downloads exactly the
 * builds made from its own source, and CI builds only what a release lacks.
 * Both hash the platform name first, so a Linux and a Windows build of the same
 * source never share a key.
 *
 * - `ue4ss` covers what UE4SS is built from: the pinned base commits and
 *   patches, and the platform's build script (its compiler flags).
 * - `mod` covers BrickadiaBridge's sources plus the ue4ss key: the mod links
 *   against UE4SS and is compiled against its headers, so it only works with
 *   the UE4SS build it was made with.
 */
export interface RuntimeKeys {
  ue4ss: string;
  mod: string;
}

/** The systems the runtime is built for, as named in the release assets. */
export type RuntimePlatform = 'linux' | 'win64';

/** The runtime platform for a Node `process.platform`; null where none is built. */
export function runtimePlatform(os: string = process.platform): RuntimePlatform | null {
  if (os === 'linux') return 'linux';
  if (os === 'win32') return 'win64';
  return null;
}

/** This machine's runtime platform; throws where none is built. */
export function hostPlatform(): RuntimePlatform {
  const platform = runtimePlatform();
  if (!platform) throw new Error(`no native runtime is built for ${process.platform}`);
  return platform;
}

export interface RuntimeBinary {
  /** which key the binary is built from */
  key: keyof RuntimeKeys;
  /** its release asset name for that key */
  asset: (key: string) => string;
  /** where it lives in runtime/, `/`-separated; it is installed under the same base name */
  file: string;
}

/** A value per binary: UE4SS, the mod, and on Windows the proxy that loads UE4SS. */
export interface Binaries<T> {
  ue4ss: T;
  mod: T;
  proxy?: T;
}

export interface PlatformRuntime {
  /** the build script, which the ue4ss key covers along with native/patches */
  build: string;
  binaries: Binaries<RuntimeBinary>;
}

/**
 * Every platform's binaries: what each is called in the release and in
 * runtime/. Linux keeps the asset names it had before Windows builds existed;
 * the keys and the extensions keep them apart from the win64 ones.
 */
export const PLATFORMS: Record<RuntimePlatform, PlatformRuntime> = {
  linux: {
    build: 'native/build.sh',
    binaries: {
      ue4ss: { key: 'ue4ss', asset: k => `libUE4SS-${k}.so`, file: 'libUE4SS.so' },
      mod: { key: 'mod', asset: k => `BrickadiaBridge-${k}.so`, file: 'BrickadiaBridge/main.so' },
    },
  },
  win64: {
    build: 'native/build.ps1',
    binaries: {
      ue4ss: { key: 'ue4ss', asset: k => `UE4SS-win64-${k}.dll`, file: 'UE4SS.dll' },
      mod: { key: 'mod', asset: k => `BrickadiaBridge-win64-${k}.dll`, file: 'BrickadiaBridge/main.dll' },
      // the dwmapi.dll the server exe imports, which loads UE4SS.dll; it is
      // built with UE4SS, so it shares its key
      proxy: { key: 'ue4ss', asset: k => `dwmapi-win64-${k}.dll`, file: 'dwmapi.dll' },
    },
  },
};

export type BinaryName = keyof Binaries<unknown>;

/** A platform's binaries with their names. */
export function runtimeBinaries(platform: RuntimePlatform): [BinaryName, RuntimeBinary][] {
  const { ue4ss, mod, proxy } = PLATFORMS[platform].binaries;
  return proxy ? [['ue4ss', ue4ss], ['proxy', proxy], ['mod', mod]] : [['ue4ss', ue4ss], ['mod', mod]];
}

function mapBinaries<T>(platform: RuntimePlatform, f: (b: RuntimeBinary) => T): Binaries<T> {
  const { ue4ss, mod, proxy } = PLATFORMS[platform].binaries;
  return { ue4ss: f(ue4ss), mod: f(mod), ...(proxy && { proxy: f(proxy) }) };
}

/**
 * Every release asset `x` is published next to `x.sha256`, which holds its
 * sha256 in `sha256sum` format (`<hex>  <name>`).
 */
export const CHECKSUM_SUFFIX = '.sha256';

const KEY_LENGTH = 16;

function filesUnder(root: string, rel: string): string[] {
  const full = path.join(root, rel);
  if (!fs.statSync(full).isDirectory()) return [rel];
  return fs.readdirSync(full).flatMap(name => filesUnder(root, path.posix.join(rel, name)));
}

// each file contributes its repo-relative path and bytes, in a fixed order, so
// the key is the same on any machine with the same checkout (.gitattributes
// checks text out with LF everywhere, so the bytes match too)
function hashFiles(root: string, rels: string[], prefix: string): string {
  const h = crypto.createHash('sha256').update(prefix);
  const files = rels.flatMap(rel => filesUnder(root, rel)).sort();
  for (const rel of files) {
    h.update(rel).update('\0').update(fs.readFileSync(path.join(root, rel))).update('\0');
  }
  return h.digest('hex').slice(0, KEY_LENGTH);
}

/** The keys for the checkout at `pluginDir`, for a build on `platform`. */
export function runtimeKeys(pluginDir: string, platform: RuntimePlatform = hostPlatform()): RuntimeKeys {
  const ue4ss = hashFiles(pluginDir, ['native/patches', PLATFORMS[platform].build], `${platform}\0`);
  const mod = hashFiles(pluginDir, ['native/BrickadiaBridge'], `${platform}\0${ue4ss}\0`);
  return { ue4ss, mod };
}

/** Release asset names for the binaries with these keys. */
export const runtimeAssets = (keys: RuntimeKeys, platform: RuntimePlatform = hostPlatform()) =>
  mapBinaries(platform, b => b.asset(keys[b.key]));

/**
 * native/build.sh leaves this in runtime/: binaries built from the local source,
 * which a download must never replace.
 */
export const LOCAL_MARKER = '.local';

/** Which keys the downloaded binaries in runtime/ were built from. */
export const STAMP = 'keys.json';

export const runtimeDir = (pluginDir: string) => path.join(pluginDir, 'runtime');

/** Where a binary lives in runtime/. */
export const binaryPath = (pluginDir: string, b: RuntimeBinary) => path.join(runtimeDir(pluginDir), ...b.file.split('/'));

/** Where each binary lives in runtime/. */
export const runtimeFiles = (pluginDir: string, platform: RuntimePlatform = hostPlatform()) =>
  mapBinaries(platform, b => binaryPath(pluginDir, b));

/** The keys recorded for the installed binaries; empty when there are none. */
export function readStamp(pluginDir: string): Partial<RuntimeKeys> {
  let v: unknown;
  try {
    v = JSON.parse(fs.readFileSync(path.join(runtimeDir(pluginDir), STAMP), 'utf8'));
  } catch {
    return {};
  }
  const field = (key: string) => {
    const x: unknown = typeof v === 'object' && v !== null ? Object.getOwnPropertyDescriptor(v, key)?.value : undefined;
    return typeof x === 'string' ? x : undefined;
  };
  return { ue4ss: field('ue4ss'), mod: field('mod') };
}
