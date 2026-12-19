import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Elf } from '../src/elf';
import { addresses } from '../src/prepare';
import { verifySignatures } from '../src/verify';
import { checkDelegateVTable, checkVTables, fieldVirtualOffset, parseVTableLayout, parseVTableOffsets } from '../src/vtables';

const overlay = path.join(__dirname, '..', '..', 'overlay');
const layout = () => parseVTableLayout(fs.readFileSync(path.join(overlay, 'VTableLayout.ini'), 'utf8'));

test('field virtuals get the offsets UE4SS derives on Linux', () => {
  const l = layout();
  // the game's FField opens with two virtuals before its destructor pair
  assert.equal(fieldVirtualOffset(l, 'FField', 'GetFieldClassPrivate'), 0x0);
  assert.equal(fieldVirtualOffset(l, 'FField', 'GetFieldSize'), 0x8);
  assert.equal(fieldVirtualOffset(l, 'FField', '__vecDelDtor'), 0x10);
  assert.equal(fieldVirtualOffset(l, 'FField', 'Serialize'), 0x20);
  // read from the Linux server's delegate property vtable
  assert.equal(fieldVirtualOffset(l, 'FMulticastDelegateProperty', 'GetMulticastDelegate'), 0x1e0);
  assert.equal(fieldVirtualOffset(l, 'FMulticastDelegateProperty', 'AddDelegate'), 0x1f0);
  assert.equal(fieldVirtualOffset(l, 'FMulticastDelegateProperty', 'RemoveDelegate'), 0x1f8);
  assert.equal(fieldVirtualOffset(l, 'FMulticastDelegateProperty', 'Missing'), undefined);
  assert.equal(fieldVirtualOffset(l, 'UObject', 'ProcessEvent'), undefined);
});

test('a layout section parses without its comments', () => {
  const l = parseVTableLayout('[A]\r\n; void* __vecDelDtor(uint32)\r\n__vecDelDtor\r\n\r\nFoo ; trailing\r\n[B]\nBar\n');
  assert.deepEqual(l.get('A'), ['__vecDelDtor', 'Foo']);
  assert.deepEqual(l.get('B'), ['Bar']);
});

// Needs a real BrickadiaServer-Linux-Shipping, which can't be redistributed:
//   GAME_BINARY=/path/to/BrickadiaServer-Linux-Shipping npm test
const binary = process.env.GAME_BINARY;

test('shipped vtable offsets and field layout match the binary', { skip: !binary && 'GAME_BINARY not set' }, () => {
  const elf = new Elf(binary!);
  const reports = verifySignatures(elf, path.join(overlay, 'UE4SS_Signatures'));
  const offsets = parseVTableOffsets(fs.readFileSync(path.join(overlay, 'VTableOffsets.linux.ini'), 'utf8'));
  const checks = [...checkVTables(elf, offsets, addresses(reports)), checkDelegateVTable(elf, layout())];
  assert.equal(checks.length, 5);
  for (const c of checks) assert.ok(c.ok, `${c.name}: ${c.note}`);
});

test('an InitializeStruct slot off either way fails its check', { skip: !binary && 'GAME_BINARY not set' }, () => {
  const elf = new Elf(binary!);
  const symbols = addresses(verifySignatures(elf, path.join(overlay, 'UE4SS_Signatures')));
  const offsets = parseVTableOffsets(fs.readFileSync(path.join(overlay, 'VTableOffsets.linux.ini'), 'utf8'));
  const at = offsets.get('UStruct.InitializeStruct')!;
  // PreloadChildren, DestroyStruct, and CustomFindProperty (UE4SS's own guess)
  for (const offset of [at - 8, at + 8, at + 16]) {
    const check = checkVTables(elf, new Map([...offsets, ['UStruct.InitializeStruct', offset]]), symbols).find(
      c => c.name === 'UStruct.InitializeStruct',
    );
    assert.equal(check?.ok, false, `0x${offset.toString(16)}: ${check?.note}`);
  }
});

test('a field layout a slot off either way fails the delegate check', { skip: !binary && 'GAME_BINARY not set' }, () => {
  const elf = new Elf(binary!);
  const short = layout();
  short.set('FField', short.get('FField')!.filter(f => f !== 'GetFieldClassPrivate'));
  const long = layout();
  long.set('FField', ['Extra', ...long.get('FField')!]);
  for (const [l, offset] of [[short, 0x1e8], [long, 0x1f8]] as const) {
    const c = checkDelegateVTable(elf, l);
    assert.equal(c.offset, offset);
    assert.equal(c.ok, false, c.note);
  }
});
