import fs from 'node:fs';
import path from 'node:path';
import { type Elf } from './elf';
import { type Pe } from './pe';
import { hex, type Resolved, resolveAnchors } from './resolvers';
import { pinnedSignature, readSignatureDir, readSignatureFile, resolveSignature } from './sigfile';

/** Symbols UE4SS returns as code addresses; everything else is a global. */
const FUNCTIONS = new Set([
  'CallFunctionByNameWithArguments',
  'ProcessLocalScriptFunction',
  'GameEngineTick',
  'StaticConstructObject',
  'FName_Constructor',
  'FName_ToString',
]);

/**
 * Without these UE4SS can't start (or, for GameEngineTick, can't use the
 * FName_Constructor override, and ExecuteInGameThread has no game thread).
 */
export const REQUIRED = new Set([
  'GUObjectArray',
  'GMalloc',
  'StaticConstructObject',
  'FName_Constructor',
  'GameEngineTick',
]);

/**
 * - verified: AOB and anchor agree on a plausible address
 * - corrected: the AOB misses or gives an implausible address; the anchor's is pinned
 * - unverified: only the AOB resolves
 * - conflict: both look plausible but disagree. Nothing is written: pinning the
 *   wrong one hooks the wrong function, so the symbol counts as unresolved
 * - unresolved: neither resolves
 * - ambiguous (Windows): the AOB's hits give different addresses, so which one
 *   UE4SS takes depends on scan order
 *
 * On Windows there is no anchor: verified means the AOB resolves to exactly one
 * function entry, or for a global to one address in writable data.
 */
export type Status = 'verified' | 'corrected' | 'unverified' | 'conflict' | 'unresolved' | 'ambiguous';

export interface SymbolReport {
  symbol: string;
  status: Status;
  /** what UE4SS will use, when anything */
  address?: number;
  aob: { address?: number; hits: number; distinct: number; plausible: boolean };
  /** Linux only */
  anchor?: Resolved & { plausible: boolean };
  note: string;
}

function plausible(elf: Elf, symbol: string, address: number | undefined) {
  if (address === undefined) return false;
  return FUNCTIONS.has(symbol) ? elf.isFunctionStart(address) : elf.isWritable(address);
}

/**
 * Check the shipped signatures against a game binary two independent ways: the
 * AOB as UE4SS would scan it, and an anchor resolver. See Status for how they
 * combine.
 */
export function verifySignatures(elf: Elf, sigDir: string): SymbolReport[] {
  const sigs = readSignatureDir(sigDir);
  const anchors = resolveAnchors(elf, sigs.map(s => s.symbol));

  return sigs.map(sig => {
    const r = resolveSignature(sig, elf);
    const aob = {
      address: r.address,
      hits: r.hits,
      distinct: r.results.length,
      plausible: plausible(elf, sig.symbol, r.address),
    };
    const a = anchors.get(sig.symbol)!;
    const anchor = { ...a, plausible: plausible(elf, sig.symbol, a.address) };
    const base = { symbol: sig.symbol, aob, anchor };

    if (aob.plausible && anchor.plausible && aob.address === anchor.address)
      return { ...base, status: 'verified', address: aob.address, note: anchor.detail };
    if (aob.plausible && anchor.plausible)
      return {
        ...base,
        status: 'conflict',
        note: `AOB gives ${hex(aob.address!)}, anchor ${hex(anchor.address!)} (${anchor.detail})`,
      };
    if (anchor.plausible) {
      const why =
        aob.address === undefined
          ? 'AOB has no match'
          : `AOB result ${hex(aob.address)} is not a ${FUNCTIONS.has(sig.symbol) ? 'function entry' : 'global'}`;
      return { ...base, status: 'corrected', address: anchor.address, note: why };
    }
    if (aob.plausible)
      return { ...base, status: 'unverified', address: aob.address, note: `anchor: ${anchor.detail}` };
    return { ...base, status: 'unresolved', note: `AOB ${aob.hits} hits; anchor: ${anchor.detail}` };
  });
}

/**
 * Check the Windows signatures against the server exe as UE4SS would scan it:
 * every executable section, each hit evaluated by the file's OnMatchFound.
 * Each must give exactly one address, a function entry (from .pdata) for code
 * and writable data for a global. Several hits are fine when they agree, as
 * GMalloc's and GUObjectArray's do (each use of the global matches). A miss is
 * reported as needing a new signature; nothing is pinned on Windows.
 */
export function verifyPeSignatures(pe: Pe, sigDir: string): SymbolReport[] {
  const files = fs.readdirSync(sigDir).filter(f => f.endsWith('.lua')).sort();
  const code = pe.codeRanges();
  return files.map((f): SymbolReport => {
    const symbol = path.basename(f, '.lua');
    const isFunction = FUNCTIONS.has(symbol);
    const what = isFunction ? 'function entry' : 'global';
    const fail = (status: Status, note: string, aob: SymbolReport['aob'] = { hits: 0, distinct: 0, plausible: false }) =>
      ({ symbol, status, aob, note: `needs a new signature: ${note}` });
    let sig;
    try {
      sig = readSignatureFile(path.join(sigDir, f));
    } catch (e) {
      return fail('unresolved', (e as Error).message);
    }
    if (!sig.pattern) return fail('unresolved', 'a pinned address, which ASLR makes meaningless on Windows');
    const hits = code.flatMap(r => sig.pattern!.scan(pe.data, r.start, r.end)).map(o => pe.rvaOf(o));
    const results = new Set<number>();
    const errors: string[] = [];
    for (const h of hits) {
      try {
        results.add(sig.evaluate!(h, pe));
      } catch (e) {
        errors.push(`${hex(h)}: ${(e as Error).message}`);
      }
    }
    const [address] = results;
    const plausible = results.size === 1 && (isFunction ? pe.isFunctionStart(address) : pe.isWritable(address));
    const aob = { address, hits: hits.length, distinct: results.size, plausible };
    if (!hits.length) return fail('unresolved', 'the AOB has no match', aob);
    if (errors.length) return fail('unresolved', `OnMatchFound failed at ${errors.join(', ')}`, aob);
    if (results.size > 1)
      return fail('ambiguous', `${hits.length} hits give ${results.size} addresses (${[...results].map(hex).join(', ')})`, aob);
    if (!plausible) return fail('unresolved', `the AOB gives ${hex(address)}, which is not a ${what}`, aob);
    const note = hits.length === 1 ? `1 hit, a ${what}` : `${hits.length} hits, all the same ${what}`;
    return { symbol, status: 'verified', address, aob, note };
  });
}

/**
 * Windows signatures UE4SS can start without. When one misses, nothing is
 * written for it and UE4SS logs that it wasn't found. Without GNatives, Lua
 * hooks on native functions that Blueprint code calls get the caller's frame
 * instead of the function's parameters.
 */
export const OPTIONAL_PE = new Set(['GNatives']);

/**
 * True when every Windows signature resolved, apart from the optional ones:
 * UE4SS has no other source there.
 */
export function usablePe(reports: SymbolReport[]) {
  return reports.length > 0 && reports.every(r => r.status === 'verified' || OPTIONAL_PE.has(r.symbol));
}

/** True when every required symbol resolves to something usable. */
export function usable(reports: SymbolReport[]) {
  return [...REQUIRED].every(s => {
    const r = reports.find(x => x.symbol === s);
    return r && r.status !== 'unresolved' && r.status !== 'conflict' && r.status !== 'ambiguous';
  });
}

/**
 * Write the signature set UE4SS will load: the shipped file where the AOB is
 * good, a pinned address where it was corrected, nothing where unresolved (so
 * UE4SS falls back to its own scan for that symbol).
 */
export function writeSignatures(reports: SymbolReport[], shippedDir: string, outDir: string) {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  for (const r of reports) {
    const file = path.join(outDir, `${r.symbol}.lua`);
    if (r.status === 'verified' || r.status === 'unverified')
      fs.copyFileSync(path.join(shippedDir, `${r.symbol}.lua`), file);
    else if (r.status === 'corrected') fs.writeFileSync(file, pinnedSignature(r.symbol, r.address!, r.note));
  }
}

export function formatReport(reports: SymbolReport[]) {
  return reports
    .map(r => {
      const at = r.address === undefined ? '-' : hex(r.address);
      return `${r.status.padEnd(10)} ${r.symbol.padEnd(32)} ${at.padEnd(12)} ${r.note}`;
    })
    .join('\n');
}
