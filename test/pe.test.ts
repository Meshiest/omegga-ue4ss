import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { isPeFile, Pe } from '../src/pe';
import { usablePe, verifyPeSignatures } from '../src/verify';
import { buildPe, DATA, hex, IMAGE_BASE, rel32 } from './pe-fixture';
import { scratchDir } from './scratch';

const GLOBAL = DATA.rva + 0x10;
const BSS = DATA.rva + 0x1000;

// lea rcx, [rip+GLOBAL]; mov rdx, rsi: two uses of one global, as GUObjectArray's
const lea = (at: number) => Buffer.concat([hex('48 8D 0D'), rel32(at, 7, GLOBAL), hex('48 89 F2 E8')]);

function image() {
  return buildPe(
    [
      [0x1000, 'CC CC CC CC'],
      // a function whose pattern hits its middle, found by crawling back to the padding
      [0x1004, '55 48 89 E5 AA BB 11 22 33 C3'],
      [0x1040, lea(0x1040)],
      [0x1080, lea(0x1080)],
      // two functions with the same prologue
      [0x10c0, '41 57 99 88 77 C3'],
      [0x1100, '41 57 99 88 77 C3'],
      // a match that isn't a function entry
      [0x1150, '90 90 DE AD BE EF'],
    ],
    [
      { begin: 0x1004, end: 0x1010 },
      { begin: 0x1040, end: 0x1050 },
      { begin: 0x1080, end: 0x1090 },
      { begin: 0x10a0, end: 0x10b0, chained: true },
      { begin: 0x10c0, end: 0x10c6 },
      { begin: 0x1100, end: 0x1106 },
      { begin: 0x1140, end: 0x1160 },
    ],
  );
}

const tmp = () => scratchDir('pe-');

function writePe() {
  const file = path.join(tmp(), 'Server.exe');
  fs.writeFileSync(file, image());
  return file;
}

const entry = (pattern: string) =>
  `function Register()\n    return "${pattern}"\nend\n\nfunction OnMatchFound(MatchAddress)\n    return MatchAddress\nend\n`;

const SIGNATURES: Record<string, string> = {
  // the shapes of the shipped Windows files
  FName_ToString: `function Register()\n    return "AA BB 11 22 33"\nend\n\nfunction OnMatchFound(MatchAddress)\n    -- crawl backward until we hit the start of the function\n    while true do\n      local int = DerefToInt32(MatchAddress)\n      if int == -858993460 then -- CC CC CC CC\n        return MatchAddress + 4\n      else\n        MatchAddress = MatchAddress - 1\n      end\n    end\n\n    return MatchAddress\nend\n`,
  GUObjectArray: `function Register()\n    return "48 8D 0D ?? ?? ?? ?? 48 89 F2 E8"\nend\n\nfunction OnMatchFound(MatchAddress)\n    local Lea = MatchAddress\n    local Offset = DerefToInt32(Lea + 3)\n    local Next = Lea + 7\n    return Next + Offset\nend\n`,
  StaticConstructObject: entry('55 48 89 E5'),
};

function sigDir(extra: Record<string, string> = {}) {
  const dir = tmp();
  for (const [name, text] of Object.entries({ ...SIGNATURES, ...extra })) fs.writeFileSync(path.join(dir, `${name}.lua`), text);
  return dir;
}

test('reads the sections, the image base and the function entries', () => {
  const pe = new Pe(writePe());
  assert.equal(pe.imageBase, IMAGE_BASE);
  assert.deepEqual(pe.sections.map(s => s.name), ['.text', '.data', '.pdata']);
  // the chained entry continues a function and is no entry of its own
  assert.deepEqual([...pe.functionStarts()], [0x1004, 0x1040, 0x1080, 0x10c0, 0x1100, 0x1140]);
  assert.ok(pe.isFunctionStart(0x1040));
  assert.ok(!pe.isFunctionStart(0x10a0));
  assert.ok(pe.isWritable(GLOBAL) && pe.isWritable(BSS));
  assert.ok(!pe.isWritable(0x1040));
  assert.ok(pe.isExecutable(0x1040) && !pe.isExecutable(GLOBAL));
  assert.equal(pe.offsetOf(BSS), -1, '.bss has no bytes in the file');
  assert.equal(pe.rvaOf(pe.offsetOf(0x1044)), 0x1044);
  assert.equal(pe.i32(0x1040 + 3), GLOBAL - (0x1040 + 7));
});

test('rejects files that are not x64 PE images', () => {
  const dir = tmp();
  const elf = path.join(dir, 'elf');
  fs.writeFileSync(elf, Buffer.from('7f454c4602010100', 'hex'));
  assert.ok(!isPeFile(elf));
  assert.throws(() => new Pe(elf), /not a Windows executable/);
  const x86 = image();
  x86.writeUInt16LE(0x14c, 0x84);
  fs.writeFileSync(path.join(dir, 'x86.exe'), x86);
  assert.ok(isPeFile(path.join(dir, 'x86.exe')));
  assert.throws(() => new Pe(path.join(dir, 'x86.exe')), /not an x64/);
});

test('each signature resolves to one function entry or one global', () => {
  const reports = verifyPeSignatures(new Pe(writePe()), sigDir());
  const by = Object.fromEntries(reports.map(r => [r.symbol, r]));
  assert.equal(by.FName_ToString.status, 'verified');
  assert.equal(by.FName_ToString.address, 0x1004);
  assert.equal(by.StaticConstructObject.address, 0x1004);
  assert.equal(by.GUObjectArray.status, 'verified');
  assert.equal(by.GUObjectArray.address, GLOBAL);
  assert.deepEqual(by.GUObjectArray.aob, { address: GLOBAL, hits: 2, distinct: 1, plausible: true });
  assert.equal(by.GUObjectArray.note, '2 hits, all the same global');
  assert.ok(usablePe(reports));
});

test('a signature that misses, hits two functions or lands mid-function needs a new one', () => {
  const reports = verifyPeSignatures(
    new Pe(writePe()),
    sigDir({
      CallFunctionByNameWithArguments: entry('12 34 56 78 9A'),
      FName_Constructor: entry('41 57 99 88 77'),
      ProcessLocalScriptFunction: entry('DE AD BE EF'),
      GMalloc: 'function Register()\n    return "zz"\nend\n',
    }),
  );
  const by = Object.fromEntries(reports.map(r => [r.symbol, r]));
  assert.equal(by.CallFunctionByNameWithArguments.status, 'unresolved');
  assert.match(by.CallFunctionByNameWithArguments.note, /^needs a new signature: the AOB has no match/);
  assert.equal(by.FName_Constructor.status, 'ambiguous');
  assert.match(by.FName_Constructor.note, /2 hits give 2 addresses \(0x10c0, 0x1100\)/);
  assert.equal(by.ProcessLocalScriptFunction.status, 'unresolved');
  assert.match(by.ProcessLocalScriptFunction.note, /0x1152, which is not a function entry/);
  assert.equal(by.GMalloc.status, 'unresolved');
  assert.match(by.GMalloc.note, /no pattern/);
  assert.equal(by.FName_ToString.status, 'verified');
  assert.ok(!usablePe(reports));
});

test('a missing optional Windows signature still lets UE4SS start', () => {
  const reports = verifyPeSignatures(new Pe(writePe()), sigDir({ GNatives: entry('12 34 56 78 9A') }));
  const by = Object.fromEntries(reports.map(r => [r.symbol, r]));
  assert.equal(by.GNatives.status, 'unresolved');
  assert.equal(by.FName_ToString.status, 'verified');
  assert.ok(usablePe(reports));
});

// Needs the real Windows server exe, which can't be redistributed:
//   GAME_BINARY_WIN=<...>\Brickadia\Binaries\Win64\BrickadiaServer-Win64-Shipping.exe npm test
const binary = process.env.GAME_BINARY_WIN;
const shipped = path.join(__dirname, '..', '..', 'overlay', 'windows', 'UE4SS_Signatures');

test('every shipped Windows signature resolves exactly once', { skip: !binary && 'GAME_BINARY_WIN not set' }, () => {
  const reports = verifyPeSignatures(new Pe(binary!), shipped);
  assert.equal(reports.length, fs.readdirSync(shipped).filter(f => f.endsWith('.lua')).length);
  for (const r of reports) {
    assert.equal(r.status, 'verified', `${r.symbol}: ${r.note}`);
    assert.equal(r.aob.distinct, 1, r.symbol);
  }
  assert.ok(usablePe(reports));
});
