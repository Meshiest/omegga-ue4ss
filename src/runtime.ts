import fs from 'node:fs';
import path from 'node:path';
import type { Log } from './log';
import {
  type Binaries,
  hostPlatform,
  LOCAL_MARKER,
  PLATFORMS,
  readStamp,
  runtimeDir,
  runtimeFiles,
  runtimeKeys,
  type RuntimePlatform,
} from './runtime-keys';

/**
 * runtime/ for a server start: the native binaries of this platform (UE4SS and
 * the BrickadiaBridge mod, plus the proxy that loads UE4SS on Windows; see
 * PLATFORMS in runtime-keys.ts). setup.sh (tools/fetch-runtime.ts) downloads
 * them when the plugin is installed or updated, the only time the source they
 * must match changes, so this only checks, without the network. Throws when a
 * binary is missing, and warns when the installed ones were built from other
 * source (an update whose binaries weren't published yet when setup.sh ran),
 * which still works but may lack what newer Lua calls. Returns where each is.
 */
export function checkRuntime(pluginDir: string, log: Log, platform: RuntimePlatform = hostPlatform()): Binaries<string> {
  const dir = runtimeDir(pluginDir);
  const files = runtimeFiles(pluginDir, platform);
  const missing = Object.values(files).filter(f => !fs.existsSync(f));
  if (missing.length) {
    throw new Error(`runtime/ lacks ${missing.join(', ')}; run the plugin's setup.sh, or ${PLATFORMS[platform].build}`);
  }
  if (fs.existsSync(path.join(dir, LOCAL_MARKER))) return files;
  const keys = runtimeKeys(pluginDir, platform);
  const stamp = readStamp(pluginDir);
  if (stamp.ue4ss !== keys.ue4ss || stamp.mod !== keys.mod) {
    log.warn("The native runtime was built from other source than this plugin's; run setup.sh to update it");
  }
  return files;
}
