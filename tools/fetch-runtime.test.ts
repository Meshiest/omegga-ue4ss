// Run by Node directly (type stripping), with the tools: `npm test`.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  CHECKSUM_SUFFIX,
  hostPlatform,
  PLATFORMS,
  readStamp,
  runtimeAssets,
  runtimeFiles,
  runtimeKeys,
  type RuntimePlatform,
} from '../src/runtime-keys.ts';
import { ChecksumMismatch, fetchRuntime, NotPublished, notPublishedHelp } from './fetch-runtime.ts';

const platforms = Object.keys(PLATFORMS) as RuntimePlatform[];

// the repo's git-ignored .scratch/test, emptied of these when the run exits
const scratch = fileURLToPath(new URL('../.scratch/test/', import.meta.url));
const made: string[] = [];
process.on('exit', () => made.forEach(dir => fs.rmSync(dir, { recursive: true, force: true })));

function checkout() {
  fs.mkdirSync(scratch, { recursive: true });
  const dir = fs.mkdtempSync(path.join(scratch, 'fetch-'));
  made.push(dir);
  const write = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  write('native/build.sh', 'build');
  write('native/build.ps1', 'build');
  write('native/patches/RE-UE4SS.patch', 'diff');
  write('native/BrickadiaBridge/src/main.cpp', 'int main;');
  return { dir, write };
}

/** Release assets by name, served as a release download URL would. */
class Release extends Map<string, string> {
  /** an asset with its checksum, as CI publishes it */
  publish(name: string, body: string) {
    const sum = crypto.createHash('sha256').update(body).digest('hex');
    return this.set(name, body).set(`${name}${CHECKSUM_SUFFIX}`, `${sum}  ${name}\n`);
  }

  /** every binary of a checkout, each named `<binary><n>` */
  publishAll(dir: string, platform: RuntimePlatform, n: number) {
    for (const [name, asset] of Object.entries(runtimeAssets(runtimeKeys(dir, platform), platform)))
      this.publish(asset, `${name}${n}`);
    return this;
  }
}

async function serve(release: Release) {
  const server = http.createServer((req, res) => {
    const body = release.get((req.url ?? '').slice(1));
    res.writeHead(body === undefined ? 404 : 200).end(body);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () => server.close(),
  };
}

const quiet = { info() {} };

/** The installed binaries' contents by name; absent ones are left out. */
function installed(dir: string, platform: RuntimePlatform) {
  const out: Record<string, string> = {};
  for (const [name, file] of Object.entries(runtimeFiles(dir, platform)))
    if (fs.existsSync(file)) out[name] = fs.readFileSync(file, 'utf8');
  return out;
}

const all = (platform: RuntimePlatform, n: number) =>
  Object.fromEntries(Object.keys(PLATFORMS[platform].binaries).map(name => [name, `${name}${n}`]));

for (const platform of platforms) {
  const names = platform === 'win64' ? ['ue4ss', 'proxy', 'mod'] : ['ue4ss', 'mod'];

  test(`${platform}: fetches each binary by key, and only those that changed`, async () => {
    const { dir, write } = checkout();
    const release = new Release();
    const server = await serve(release);
    try {
      release.publishAll(dir, platform, 1);
      assert.deepEqual(await fetchRuntime(dir, server.url, quiet, platform), names);
      assert.deepEqual(installed(dir, platform), all(platform, 1));
      assert.deepEqual(
        await fetchRuntime(dir, server.url, quiet, platform),
        [],
        'nothing changed, nothing fetched',
      );

      write('native/BrickadiaBridge/src/main.cpp', 'int main2;');
      release.publishAll(dir, platform, 2);
      assert.deepEqual(await fetchRuntime(dir, server.url, quiet, platform), ['mod']);
      assert.deepEqual(installed(dir, platform), { ...all(platform, 1), mod: 'mod2' });

      // the proxy is built with UE4SS, so it follows the ue4ss key
      write('native/patches/RE-UE4SS.patch', 'diff2');
      release.publishAll(dir, platform, 3);
      assert.deepEqual(await fetchRuntime(dir, server.url, quiet, platform), names);
      assert.deepEqual(installed(dir, platform), all(platform, 3));
    } finally {
      server.close();
    }
  });

  test(`${platform}: a failed download leaves the installed set as it was`, async () => {
    const { dir, write } = checkout();
    const release = new Release();
    const server = await serve(release);
    try {
      release.publishAll(dir, platform, 1);
      await fetchRuntime(dir, server.url, quiet, platform);

      // a UE4SS change: the new UE4SS is published, its mod isn't yet
      write('native/patches/RE-UE4SS.patch', 'diff2');
      release.publish(runtimeAssets(runtimeKeys(dir, platform), platform).ue4ss, 'ue4ss2');
      await assert.rejects(fetchRuntime(dir, server.url, quiet, platform), NotPublished);
      assert.deepEqual(installed(dir, platform), all(platform, 1), 'no new UE4SS under the old mod');
    } finally {
      server.close();
    }
  });

  test(`${platform}: a binary that doesn't match its checksum is never installed`, async () => {
    const { dir, write } = checkout();
    const release = new Release();
    const server = await serve(release);
    try {
      release.publishAll(dir, platform, 1);
      await fetchRuntime(dir, server.url, quiet, platform);
      const stamp = readStamp(dir);

      write('native/BrickadiaBridge/src/main.cpp', 'int main2;');
      const mod = runtimeAssets(runtimeKeys(dir, platform), platform).mod;
      release.publish(mod, 'mod2').set(mod, 'tampered');
      await assert.rejects(fetchRuntime(dir, server.url, quiet, platform), ChecksumMismatch);
      assert.deepEqual(installed(dir, platform), all(platform, 1));
      assert.deepEqual(readStamp(dir), stamp, 'the stamp still names the installed build');
    } finally {
      server.close();
    }
  });

  test(`${platform}: a binary published without a checksum is not installed`, async () => {
    const { dir } = checkout();
    const release = new Release();
    const server = await serve(release);
    try {
      release.publishAll(dir, platform, 1);
      release.delete(`${runtimeAssets(runtimeKeys(dir, platform), platform).ue4ss}${CHECKSUM_SUFFIX}`);
      await assert.rejects(fetchRuntime(dir, server.url, quiet, platform), NotPublished);
      assert.deepEqual(installed(dir, platform), {});
    } finally {
      server.close();
    }
  });

  test(`${platform}: a local build in runtime/ is never replaced`, async () => {
    const { dir, write } = checkout();
    write('runtime/.local', '');
    for (const [name, file] of Object.entries(runtimeFiles(dir, platform)))
      write(path.relative(dir, file), `local ${name}`);
    assert.deepEqual(await fetchRuntime(dir, 'http://127.0.0.1:9/', quiet, platform), []);
    assert.deepEqual(
      installed(dir, platform),
      Object.fromEntries(names.map(n => [n, `local ${n}`])),
    );
  });
}

test('a checksum file in any case, with or without the file name, is accepted', async () => {
  const { dir } = checkout();
  const release = new Release();
  const server = await serve(release);
  try {
    release.publishAll(dir, 'linux', 1);
    const { ue4ss, mod } = runtimeAssets(runtimeKeys(dir, 'linux'), 'linux');
    const sum = (body: string) => crypto.createHash('sha256').update(body).digest('hex');
    release.set(`${ue4ss}${CHECKSUM_SUFFIX}`, sum('ue4ss1').toUpperCase());
    release.set(`${mod}${CHECKSUM_SUFFIX}`, `${sum('mod1')} *${mod}\r\n`);
    assert.deepEqual(await fetchRuntime(dir, server.url, quiet, 'linux'), ['ue4ss', 'mod']);

    release.set(`${mod}${CHECKSUM_SUFFIX}`, 'not a checksum');
    fs.rmSync(path.join(dir, 'runtime'), { recursive: true });
    await assert.rejects(fetchRuntime(dir, server.url, quiet, 'linux'), /not a sha256 checksum/);
    assert.deepEqual(installed(dir, 'linux'), {});
  } finally {
    server.close();
  }
});

test('a release with only Linux builds installs nothing on Windows, and says so', async () => {
  const { dir } = checkout();
  const release = new Release();
  const server = await serve(release);
  try {
    release.publishAll(dir, 'linux', 1);
    await assert.rejects(fetchRuntime(dir, server.url, quiet, 'win64'), NotPublished);
    assert.equal(fs.existsSync(path.join(dir, 'runtime')), false);
    assert.match(notPublishedHelp('win64', dir), /no Windows \(win64\) build/);
    assert.match(notPublishedHelp('win64', dir), /starts without UE4SS/);
  } finally {
    server.close();
  }
});

test('the script exits cleanly, installing nothing, when the release has no build for this system', async () => {
  const { dir } = checkout();
  const server = await serve(new Release());
  try {
    const script = fileURLToPath(new URL('./fetch-runtime.ts', import.meta.url));
    const { stdout, stderr } = await promisify(execFile)(
      process.execPath,
      ['--experimental-strip-types', '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', script, dir],
      { env: { ...process.env, RUNTIME_BASE_URL: server.url } },
    );
    assert.match(stdout, /Downloading/);
    assert.match(stderr, /Could not fetch the native runtime: not published yet/);
    assert.ok(stderr.includes(notPublishedHelp(hostPlatform(), dir)), stderr);
    assert.equal(fs.existsSync(path.join(dir, 'runtime')), false);
  } finally {
    server.close();
  }
});
