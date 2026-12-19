import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { checkRuntime } from '../src/runtime';
import {
  PLATFORMS,
  runtimeAssets,
  runtimeFiles,
  runtimeKeys,
  type RuntimePlatform,
  runtimePlatform,
  STAMP,
} from '../src/runtime-keys';
import { scratchDir } from './scratch';

const platforms = Object.keys(PLATFORMS) as RuntimePlatform[];

function checkout() {
  const dir = scratchDir('keys-');
  const write = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  write('native/build.sh', 'build');
  write('native/build.ps1', 'build');
  write('native/patches/RE-UE4SS.base', 'abc');
  write('native/patches/RE-UE4SS.patch', 'diff');
  write('native/BrickadiaBridge/CMakeLists.txt', 'cmake');
  write('native/BrickadiaBridge/src/main.cpp', 'int main;');
  return { dir, write };
}

for (const platform of platforms) {
  test(`${platform}: a mod-only change keeps the ue4ss key and changes the mod key`, () => {
    const { dir, write } = checkout();
    const before = runtimeKeys(dir, platform);
    write('native/BrickadiaBridge/src/main.cpp', 'int main2;');
    const after = runtimeKeys(dir, platform);
    assert.equal(after.ue4ss, before.ue4ss);
    assert.notEqual(after.mod, before.mod);
  });

  test(`${platform}: a ue4ss change changes both keys, since the mod is built against it`, () => {
    const { dir, write } = checkout();
    const before = runtimeKeys(dir, platform);
    write('native/patches/RE-UE4SS.patch', 'diff2');
    const after = runtimeKeys(dir, platform);
    assert.notEqual(after.ue4ss, before.ue4ss);
    assert.notEqual(after.mod, before.mod);
  });

  test(`${platform}: keys depend on content, not on where the checkout is`, () => {
    assert.deepEqual(runtimeKeys(checkout().dir, platform), runtimeKeys(checkout().dir, platform));
  });
}

test('the same source has other keys, and so other assets, on each platform', () => {
  const { dir } = checkout();
  const linux = runtimeKeys(dir, 'linux');
  const win64 = runtimeKeys(dir, 'win64');
  assert.notEqual(linux.ue4ss, win64.ue4ss);
  assert.notEqual(linux.mod, win64.mod);
});

test("a build script change changes only its own platform's keys", () => {
  const { dir, write } = checkout();
  const before = { linux: runtimeKeys(dir, 'linux'), win64: runtimeKeys(dir, 'win64') };
  write('native/build.ps1', 'build2');
  assert.deepEqual(runtimeKeys(dir, 'linux'), before.linux);
  assert.notEqual(runtimeKeys(dir, 'win64').ue4ss, before.win64.ue4ss);
});

// a change here gives every checkout keys that no published build has
test('the keys of a known source stay the same', () => {
  const { dir } = checkout();
  assert.deepEqual(runtimeKeys(dir, 'linux'), { ue4ss: 'e7c044f56b8031ec', mod: '71a034aa5bf5abd3' });
  assert.deepEqual(runtimeKeys(dir, 'win64'), { ue4ss: '396f1dc3e9322c85', mod: '6015bcaf79f48856' });
});

test('asset names carry the platform', () => {
  const keys = { ue4ss: 'aaaa', mod: 'bbbb' };
  assert.deepEqual(runtimeAssets(keys, 'linux'), {
    ue4ss: 'libUE4SS-aaaa.so',
    mod: 'BrickadiaBridge-bbbb.so',
  });
  assert.deepEqual(runtimeAssets(keys, 'win64'), {
    ue4ss: 'UE4SS-win64-aaaa.dll',
    mod: 'BrickadiaBridge-win64-bbbb.dll',
    proxy: 'dwmapi-win64-aaaa.dll',
  });
  assert.match(runtimeAssets(runtimeKeys(checkout().dir, 'linux'), 'linux').mod, /^BrickadiaBridge-[0-9a-f]{16}\.so$/);
});

test('each Node platform maps to the runtime built for it', () => {
  assert.equal(runtimePlatform('linux'), 'linux');
  assert.equal(runtimePlatform('win32'), 'win64');
  assert.equal(runtimePlatform('darwin'), null);
});

// the keys hash bytes, so this checkout must have the bytes CI hashes
test('the sources the keys hash are checked out with LF line endings', () => {
  const root = path.join(__dirname, '..', '..');
  const walk = (rel: string): string[] =>
    fs.statSync(path.join(root, rel)).isDirectory()
      ? fs.readdirSync(path.join(root, rel)).flatMap(n => walk(path.join(rel, n)))
      : [rel];
  const sources = ['native/patches', 'native/BrickadiaBridge', ...platforms.map(p => PLATFORMS[p].build)];
  const crlf = sources.flatMap(walk).filter(rel => fs.readFileSync(path.join(root, rel)).includes('\r\n'));
  assert.deepEqual(crlf, []);
});

// what tools/fetch-runtime.ts leaves after a download
function installed(dir: string, write: (rel: string, text: string) => void, platform: RuntimePlatform) {
  for (const file of Object.values(runtimeFiles(dir, platform))) write(path.relative(dir, file), 'bin');
  write(`runtime/${STAMP}`, JSON.stringify(runtimeKeys(dir, platform)));
}

for (const platform of platforms) {
  const quiet = { info() {}, warn() {} };

  test(`${platform}: a server start needs every binary`, () => {
    const { dir, write } = checkout();
    const files = runtimeFiles(dir, platform);
    assert.throws(() => checkRuntime(dir, quiet, platform), /lacks/);
    write(path.relative(dir, files.ue4ss), 'lib');
    assert.throws(
      () => checkRuntime(dir, quiet, platform),
      (e: Error) => e.message.includes(files.mod) && !e.message.includes(files.ue4ss),
    );
    installed(dir, write, platform);
    assert.deepEqual(checkRuntime(dir, quiet, platform), files);
  });

  test(`${platform}: a server start warns when the binaries were built from other source`, () => {
    const { dir, write } = checkout();
    installed(dir, write, platform);
    const warnings: unknown[] = [];
    const log = { info() {}, warn: (...a: unknown[]) => void warnings.push(a) };
    checkRuntime(dir, log, platform);
    assert.equal(warnings.length, 0);
    write('native/BrickadiaBridge/src/main.cpp', 'int main2;');
    checkRuntime(dir, log, platform);
    assert.equal(warnings.length, 1);
  });

  test(`${platform}: a local build is never other source`, () => {
    const { dir, write } = checkout();
    write('runtime/.local', '');
    for (const file of Object.values(runtimeFiles(dir, platform))) write(path.relative(dir, file), 'bin');
    write('native/BrickadiaBridge/src/main.cpp', 'changed');
    const warnings: unknown[] = [];
    checkRuntime(dir, { info() {}, warn: (...a: unknown[]) => void warnings.push(a) }, platform);
    assert.deepEqual(warnings, []);
  });
}

test('the Windows runtime has the proxy, under the ue4ss key', () => {
  const { dir } = checkout();
  const files = runtimeFiles(dir, 'win64');
  assert.equal(path.basename(files.proxy ?? ''), 'dwmapi.dll');
  assert.equal(path.basename(files.ue4ss), 'UE4SS.dll');
  assert.equal(path.basename(files.mod), 'main.dll');
  assert.equal(runtimeFiles(dir, 'linux').proxy, undefined);
  assert.equal(PLATFORMS.win64.binaries.proxy?.key, 'ue4ss');
});
