// Prints the content keys and release asset names for a checkout, as
// GITHUB_OUTPUT lines, for CI to decide what to build and publish.
//
//   node tools/runtime-keys.ts [repo dir] [linux|win64]     (default: this machine's)
//
// Run by Node directly (type stripping), not built: it's not part of the plugin.
import { hostPlatform, PLATFORMS, type RuntimePlatform, runtimeBinaries, runtimeKeys } from '../src/runtime-keys.ts';

const arg = process.argv[3];
if (arg !== undefined && !Object.hasOwn(PLATFORMS, arg)) {
  console.error(`unknown platform ${arg}; one of ${Object.keys(PLATFORMS).join(', ')}`);
  process.exit(1);
}
const platform = (arg as RuntimePlatform | undefined) ?? hostPlatform();
const keys = runtimeKeys(process.argv[2] ?? '.', platform);
const lines = [`platform=${platform}`, `ue4ss=${keys.ue4ss}`, `mod=${keys.mod}`];
for (const [name, b] of runtimeBinaries(platform)) lines.push(`${name}_asset=${b.asset(keys[b.key])}`);
process.stdout.write(`${lines.join('\n')}\n`);
