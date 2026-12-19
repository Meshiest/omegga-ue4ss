import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { type Elf } from '../src/elf';
import { pinnedSignature, readSignatureFile } from '../src/sigfile';
import { scratchDir } from './scratch';

const tmp = scratchDir('sig-');
const write = (name: string, text: string) => {
  const file = path.join(tmp, `${name}.lua`);
  fs.writeFileSync(file, text);
  return file;
};
// i32 reads a fixed displacement, enough to check the arithmetic
const fakeElf = { i32: () => 0x100 } as unknown as Elf;

test('entry signatures return the match', () => {
  const sig = readSignatureFile(write('A', 'function Register()\n    return "48 8B ??"\nend\nfunction OnMatchFound(MatchAddress)\n    return MatchAddress\nend\n'));
  assert.equal(sig.evaluate!(0x1000, fakeElf), 0x1000);
});

test('RIP-relative signatures decode the operand', () => {
  const sig = readSignatureFile(
    write('B', 'function Register() return "48 8B" end\nfunction OnMatchFound(MatchAddress)\n    local Insn = MatchAddress + 14\n    return Insn + 7 + DerefToInt32(Insn + 3)\nend\n'),
  );
  assert.equal(sig.evaluate!(0x1000, fakeElf), 0x1000 + 14 + 7 + 0x100);
});

test('inline RIP-relative signatures with an adjustment', () => {
  const sig = readSignatureFile(
    write('C', 'function Register() return "8B 05" end\nfunction OnMatchFound(MatchAddress)\n    return MatchAddress + 6 + DerefToInt32(MatchAddress + 2) - 8\nend\n'),
  );
  assert.equal(sig.evaluate!(0x1000, fakeElf), 0x1000 + 6 + 0x100 - 8);
});

test('pinned files round-trip', () => {
  const sig = readSignatureFile(write('GMalloc', pinnedSignature('GMalloc', 0xa233e40, 'test')));
  assert.equal(sig.pinned, 0xa233e40);
});

test('unsupported OnMatchFound is an error, not a guess', () => {
  assert.throws(() => readSignatureFile(write('D', 'function Register() return "90" end\nfunction OnMatchFound(m) return m * 2 end\n')));
});

test('straight-line locals decode a RIP-relative operand', () => {
  const sig = readSignatureFile(
    write('E', 'function Register()\n    return "41 89 D0"\nend\n\nfunction OnMatchFound(MatchAddress)\n    local Mov = MatchAddress + 6\n    local Offset = DerefToInt32(Mov + 3)\n    local Next = Mov + 7\n    return Next + Offset\nend\n'),
  );
  assert.equal(sig.evaluate!(0x1000, fakeElf), 0x1000 + 6 + 7 + 0x100);
});

test('a crawl back to the int3 padding finds the function entry', () => {
  const sig = readSignatureFile(
    write('F', 'function Register()\r\n    return "4C 8D 7E ??"\r\nend\r\n\r\nfunction OnMatchFound(MatchAddress)\r\n    while true do\r\n      local int = DerefToInt32(MatchAddress)\r\n      if int == -858993460 then -- CC CC CC CC\r\n        return MatchAddress + 4\r\n      else\r\n        MatchAddress = MatchAddress - 1\r\n      end\r\n    end\r\n\r\n    return MatchAddress\r\nend\r\n'),
  );
  // padding at 0xff0..0xff3, so the function starts at 0xff4
  const code = { i32: (a: number) => (a === 0xff0 ? -858993460 : 0) };
  assert.equal(sig.evaluate!(0x1010, code), 0xff4);
  assert.throws(() => sig.evaluate!(0x1010, { i32: () => 0 }), /no padding/);
});

test('commented-out patterns and block comments are not code', () => {
  const sig = readSignatureFile(
    write('G', 'function Register()\n    -- return "11 22"\n    return "33 44"\nend\n\nfunction OnMatchFound(MatchAddress)\n    return MatchAddress + 2\n\n    --[[ older\n    return MatchAddress\n    --]]\nend\n'),
  );
  assert.equal(sig.pattern!.text, '33 44');
  assert.equal(sig.evaluate!(0x1000, fakeElf), 0x1002);
});
