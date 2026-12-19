import fs from 'node:fs';
import path from 'node:path';
import { type Elf } from './elf';
import { Pattern } from './pattern';

/** What evaluating OnMatchFound reads from the binary: DerefToInt32. */
export interface Int32Reader {
  i32(address: number): number;
}

/**
 * A UE4SS_Signatures/*.lua file, understood well enough to evaluate offline.
 *
 * Supported shapes (the ones this plugin ships and writes):
 * - `Register()` returns a pattern; `OnMatchFound` returns `MatchAddress`
 * - `OnMatchFound` decodes a RIP-relative operand:
 *     `local Insn = MatchAddress + N` ... `return Insn + L + DerefToInt32(Insn + D)`
 * - `return MatchAddress + L + DerefToInt32(MatchAddress + D) - K`
 * - a pinned file whose chunk is just `return 0xADDRESS`
 * - straight-line locals summing names, numbers and `DerefToInt32(...)`, as the
 *   Windows files decode their RIP-relative operands
 * - a crawl back from the match to the int3 padding before the function
 *   (`while true do ... if DerefToInt32(MatchAddress) == -858993460 ...`)
 */
export interface SignatureFile {
  symbol: string;
  file: string;
  pattern?: Pattern;
  pinned?: number;
  evaluate?: (match: number, image: Int32Reader) => number;
}

/** How far back a crawl to the function's padding looks before giving up. */
const CRAWL_LIMIT = 0x10000;

function crawlBack(body: string): SignatureFile['evaluate'] {
  const crawl = body.match(
    /while\s+true\s+do\s+local\s+(\w+)\s*=\s*DerefToInt32\(\s*(\w+)\s*\)\s+if\s+\1\s*==\s*(-?\d+)\s+then\s+return\s+\2\s*\+\s*(\d+)\s+else\s+\2\s*=\s*\2\s*-\s*1\s+end\s+end/,
  );
  if (!crawl) return undefined;
  const [marker, skip] = [Number(crawl[3]), Number(crawl[4])];
  return (m, image) => {
    for (let a = m; a > m - CRAWL_LIMIT; a--) if (image.i32(a) === marker) return a + skip;
    throw new Error(`no padding within 0x${CRAWL_LIMIT.toString(16)} bytes before 0x${m.toString(16)}`);
  };
}

type Expr = (vars: Map<string, number>, image: Int32Reader) => number;

/** `a + b - DerefToInt32(c + 3)`: names, numbers, DerefToInt32 and parentheses. */
function parseExpr(text: string): Expr | undefined {
  const tokens = text.match(/0x[0-9a-fA-F]+|\d+|\w+|\S/g) ?? [];
  let i = 0;
  const term = (): Expr | undefined => {
    const t = tokens[i++];
    if (t === undefined) return undefined;
    if (/^(0x[0-9a-fA-F]+|\d+)$/.test(t)) {
      const n = Number(t);
      return () => n;
    }
    if (t === '(') {
      const e = sum();
      return tokens[i++] === ')' ? e : undefined;
    }
    if (t === 'DerefToInt32') {
      if (tokens[i++] !== '(') return undefined;
      const e = sum();
      if (!e || tokens[i++] !== ')') return undefined;
      return (vars, image) => image.i32(e(vars, image));
    }
    if (/^[A-Za-z_]\w*$/.test(t))
      return vars => {
        const v = vars.get(t);
        if (v === undefined) throw new Error(`${t} is not set`);
        return v;
      };
    return undefined;
  };
  const sum = (): Expr | undefined => {
    let left = term();
    while (left && (tokens[i] === '+' || tokens[i] === '-')) {
      const sign = tokens[i++] === '+' ? 1 : -1;
      const right = term();
      if (!right) return undefined;
      const l = left;
      left = (vars, image) => l(vars, image) + sign * right(vars, image);
    }
    return left;
  };
  const e = sum();
  return e && i === tokens.length ? e : undefined;
}

/** Assignments, then a return, with no branches or loops. */
function straightLine(param: string, body: string): SignatureFile['evaluate'] {
  const lines = body
    .replace(/\bend\s*$/, '')
    .split(/[\n;]/)
    .map(l => l.trim())
    .filter(Boolean);
  const steps: { name?: string; expr: Expr }[] = [];
  for (const line of lines) {
    const ret = line.match(/^return\s+(.+)$/);
    const assign = ret ? null : line.match(/^(?:local\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/);
    const expr = parseExpr(ret?.[1] ?? assign?.[2] ?? '');
    if (!expr) return undefined;
    steps.push({ name: assign?.[1], expr });
    if (ret) break;
  }
  if (!steps.length || steps[steps.length - 1].name !== undefined) return undefined;
  return (m, image) => {
    const vars = new Map([[param, m]]);
    for (const step of steps) {
      const v = step.expr(vars, image);
      if (step.name === undefined) return v;
      vars.set(step.name, v);
    }
    throw new Error('no return');
  };
}

function evaluator(param: string, body: string): SignatureFile['evaluate'] {
  const crawl = crawlBack(body);
  if (crawl) return crawl;
  if (/return\s+MatchAddress\s*\n/.test(body)) return m => m;
  const base = body.match(/local\s+Insn\s*=\s*MatchAddress\s*\+\s*(\d+)/);
  const ret = body.match(
    /return\s+Insn\s*\+\s*(\d+)\s*\+\s*DerefToInt32\(Insn\s*\+\s*(\d+)\)/,
  );
  if (base && ret) {
    const [n, len, disp] = [Number(base[1]), Number(ret[1]), Number(ret[2])];
    return (m, image) => m + n + len + image.i32(m + n + disp);
  }
  const inline = body.match(
    /return\s+MatchAddress\s*\+\s*(\d+)\s*\+\s*DerefToInt32\(MatchAddress\s*\+\s*(\d+)\)\s*-\s*(\d+)/,
  );
  if (inline) {
    const [len, disp, k] = inline.slice(1).map(Number);
    return (m, image) => m + len + image.i32(m + disp) - k;
  }
  if (/\b(while|for|if|repeat|function)\b/.test(body)) return undefined;
  return straightLine(param, body);
}

// block comments (`--[[ ... ]]`) first: only their first line starts with `--`
const stripComments = (lua: string) =>
  lua.replace(/--\[(=*)\[[\s\S]*?\]\1\]/g, '').replace(/--.*$/gm, '');

export function readSignatureFile(file: string): SignatureFile {
  const symbol = path.basename(file, '.lua');
  const lua = stripComments(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));

  const pinned = lua.trim().match(/^return\s+(0x[0-9a-fA-F]+|\d+)\s*$/);
  if (pinned) return { symbol, file, pinned: Number(pinned[1]) };

  const [register, onMatch = ''] = lua.split(/function\s+OnMatchFound/);
  const pattern = register.match(/return\s+"([0-9A-Fa-f? ]+)"/);
  if (!pattern) throw new Error(`${file}: no pattern returned by Register()`);
  const head = onMatch.match(/^\s*\(\s*([A-Za-z_]\w*)\s*\)/);
  const evaluate = head ? evaluator(head[1], onMatch.slice(head[0].length)) : undefined;
  if (!evaluate) throw new Error(`${file}: unsupported OnMatchFound`);
  return { symbol, file, pattern: new Pattern(pattern[1]), evaluate };
}

export function readSignatureDir(dir: string): SignatureFile[] {
  return fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.lua'))
    .sort()
    .map(f => readSignatureFile(path.join(dir, f)));
}

/**
 * What UE4SS would resolve: scan the executable code, evaluate each hit in
 * address order, and take the first. Also returns every distinct result, so a
 * caller can tell a unique match from an ambiguous one.
 */
export function resolveSignature(
  sig: SignatureFile,
  elf: Elf,
): { address?: number; hits: number; results: number[] } {
  if (sig.pinned !== undefined)
    return { address: sig.pinned, hits: 1, results: [sig.pinned] };
  const { start, end } = elf.textRange();
  const hits = sig.pattern!.scan(elf.data, start, end).map(o => elf.vaddrOf(o));
  const results = [...new Set(hits.map(h => sig.evaluate!(h, elf)))];
  return { address: hits.length ? sig.evaluate!(hits[0], elf) : undefined, hits: hits.length, results };
}

/** A signature file that resolves to one fixed address in one binary. */
export function pinnedSignature(symbol: string, address: number, reason: string) {
  return (
    `-- ${symbol}: pinned by omegga-ue4ss for one game binary (${reason}).\n` +
    `-- Rewritten on every server start; the shipped AOB is in the plugin's overlay.\n` +
    `return 0x${address.toString(16)}\n`
  );
}
