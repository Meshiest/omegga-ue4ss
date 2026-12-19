import fs from 'node:fs';
import path from 'node:path';

/** the repo's git-ignored .scratch/test, from build/test where tests run */
const ROOT = path.join(__dirname, '..', '..', '.scratch', 'test');
const made: string[] = [];

process.on('exit', () => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

/** A fresh directory under .scratch/test, removed when the test process exits. */
export function scratchDir(prefix: string): string {
  fs.mkdirSync(ROOT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(ROOT, prefix));
  made.push(dir);
  return dir;
}
