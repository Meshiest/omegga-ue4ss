// Downloads the native binaries this checkout's source needs into runtime/, the
// builds for this system (linux, or win64 on Windows). setup.sh runs it, which
// omegga does on `omegga install` and on every plugin update; a failure warns
// without failing the install, and the server start then reports what's missing.
//
//   node tools/fetch-runtime.ts [plugin dir]     (RUNTIME_BASE_URL overrides the host)
//
// Run by Node directly (type stripping), not built: it's not part of the plugin.
// On Windows omegga runs setup.sh in its bash sandbox, where only a few host
// programs run for real, node among them; this needs nothing but Node itself.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  binaryPath,
  CHECKSUM_SUFFIX,
  hostPlatform,
  LOCAL_MARKER,
  readStamp,
  runtimeBinaries,
  runtimeDir,
  runtimeKeys,
  type RuntimePlatform,
  runtimePlatform,
  STAMP,
} from '../src/runtime-keys.ts';

/** Where CI publishes the binaries. */
export const DEFAULT_RUNTIME_BASE_URL =
  'https://github.com/Meshiest/omegga-ue4ss/releases/download/runtime';

interface Log {
  info(...args: unknown[]): void;
}

/** A binary for this source isn't in the release (yet). */
export class NotPublished extends Error {}

/** A downloaded binary isn't what its published checksum says. */
export class ChecksumMismatch extends Error {}

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (res.status === 404) throw new NotPublished(`not published yet: ${url}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Download an asset and check it against its `<asset>.sha256`. A missing
 * checksum counts as not published, so the binary is never installed: CI
 * uploads each binary together with its checksum, and every key this computes
 * hashes the platform name, which no key of a binary published without a
 * checksum did. A binary without one is an upload still in progress, or a
 * host whose files can't be checked.
 */
async function downloadChecked(url: string): Promise<Buffer> {
  const sumUrl = `${url}${CHECKSUM_SUFFIX}`;
  const expected = /^([0-9a-f]{64})(\s|$)/i.exec((await download(sumUrl)).toString('utf8').trim())?.[1];
  if (!expected) throw new Error(`not a sha256 checksum: ${sumUrl}`);
  const bytes = await download(url);
  const actual = crypto.createHash('sha256').update(bytes).digest('hex');
  if (actual !== expected.toLowerCase()) {
    throw new ChecksumMismatch(`${url} has sha256 ${actual}, but ${sumUrl} says ${expected}`);
  }
  return bytes;
}

/**
 * Download the binaries runtime/ lacks for this source, only those (a mod-only
 * update fetches only the mod). Every one is downloaded and checked before any
 * is installed, so a failure leaves the installed set as it was: a mod never
 * runs against a UE4SS it wasn't built with. Leaves a local build
 * (native/build.sh) alone. Returns the names fetched.
 */
export async function fetchRuntime(
  pluginDir: string,
  baseUrl: string,
  log: Log,
  platform: RuntimePlatform = hostPlatform(),
): Promise<string[]> {
  const dir = runtimeDir(pluginDir);
  if (fs.existsSync(path.join(dir, LOCAL_MARKER))) return [];
  const keys = runtimeKeys(pluginDir, platform);
  const stamp = readStamp(pluginDir);
  const stale = runtimeBinaries(platform).filter(
    ([, b]) => stamp[b.key] !== keys[b.key] || !fs.existsSync(binaryPath(pluginDir, b)),
  );

  const fetched: { name: string; file: string; bytes: Buffer }[] = [];
  for (const [name, b] of stale) {
    const url = `${baseUrl.replace(/\/+$/, '')}/${b.asset(keys[b.key])}`;
    log.info('Downloading', url);
    fetched.push({ name, file: binaryPath(pluginDir, b), bytes: await downloadChecked(url) });
  }
  // each file is replaced by a rename: a running game maps them
  for (const { file, bytes } of fetched) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, bytes, { mode: 0o755 });
    fs.renameSync(tmp, file);
  }
  if (fetched.length) {
    const tmp = path.join(dir, `${STAMP}.tmp-${process.pid}`);
    fs.writeFileSync(
      tmp,
      `${JSON.stringify({ ue4ss: keys.ue4ss, mod: keys.mod }, null, 2)}\n`,
    );
    fs.renameSync(tmp, path.join(dir, STAMP));
  }
  return fetched.map(f => f.name);
}

/** What to tell the owner when the release has no build for this source. */
export function notPublishedHelp(platform: RuntimePlatform, pluginDir: string) {
  const retry = `cd ${pluginDir} && node --experimental-strip-types tools/fetch-runtime.ts`;
  const lines =
    platform === 'win64'
      ? [
          'The runtime release has no Windows (win64) build for this version. Windows builds',
          'are newer than the Linux ones, so the release may have none for this version at all,',
          'or CI is still building them. Progress:',
          '  https://github.com/Meshiest/omegga-ue4ss/actions',
          'The server starts without UE4SS (or keeps the binaries it has). To check again later:',
          `  ${retry}`,
        ]
      : [
          // a fresh push: CI publishes the binaries for each commit on main a
          // little after it lands
          'CI is probably still building the binaries for this version: a few minutes',
          'for a mod change, much longer when UE4SS itself changed. Progress:',
          '  https://github.com/Meshiest/omegga-ue4ss/actions',
          'When it finishes, download them and restart the server:',
          `  ${retry}`,
          'Until then the server keeps the binaries it has, or starts without UE4SS.',
        ];
  return lines.map(l => `[ue4ss] ${l}`).join('\n');
}

// argv[1] is the path as given and the module URL is the real path; they
// differ when the plugin directory is reached through a link
function isMain() {
  try {
    return fs.realpathSync(process.argv[1] ?? '') === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  const pluginDir = path.resolve(
    process.argv[2] ??
      path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  );
  const log = { info: (...a: unknown[]) => console.log('[ue4ss]', ...a) };
  const platform = runtimePlatform();
  if (!platform) {
    console.warn(`[ue4ss] No native runtime is built for ${process.platform}; the server starts without UE4SS`);
  } else {
    fetchRuntime(
      pluginDir,
      process.env.RUNTIME_BASE_URL || DEFAULT_RUNTIME_BASE_URL,
      log,
      platform,
    ).then(
      fetched => {
        if (!fetched.length) log.info('The native runtime needs no download');
      },
      (e: Error) => {
        console.warn('[ue4ss] Could not fetch the native runtime:', e.message);
        if (e instanceof NotPublished) console.warn(notPublishedHelp(platform, pluginDir));
        else if (e instanceof ChecksumMismatch) {
          console.warn('[ue4ss] Nothing was installed: the server keeps the binaries it has, or starts without UE4SS.');
        }
      },
    );
  }
}
