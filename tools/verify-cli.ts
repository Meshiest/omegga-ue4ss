// Check the shipped signatures against a game binary without starting it.
//
//   npm run verify -- <BrickadiaServer-Linux-Shipping | BrickadiaServer-Win64-Shipping.exe> [signature dir]
//
// The binary's format picks the checks: the ELF anchors and vtable offsets on
// Linux, or on Windows each AOB resolving once (overlay/windows/).
// Exit status: 0 when the binary is usable (on Linux some symbols may be
// pinned), 1 otherwise.
import path from 'node:path';
import fs from 'node:fs';
import { Elf } from '../src/elf';
import { isPeFile, Pe } from '../src/pe';
import { addresses } from '../src/prepare';
import { checkDelegateVTable, checkVTables, parseVTableLayout, parseVTableOffsets } from '../src/vtables';
import { formatReport, usable, usablePe, verifyPeSignatures, verifySignatures } from '../src/verify';

const [binary, sigArg] = process.argv.slice(2);
if (!binary) {
  console.error('usage: verify-cli <game binary> [signature dir]');
  process.exit(2);
}
const overlay = path.join(__dirname, '..', '..', 'overlay');
const started = Date.now();
let ok: boolean;
if (isPeFile(binary)) {
  const reports = verifyPeSignatures(new Pe(binary), sigArg ?? path.join(overlay, 'windows', 'UE4SS_Signatures'));
  console.log(formatReport(reports));
  ok = usablePe(reports);
} else {
  const sigDir = sigArg ?? path.join(overlay, 'UE4SS_Signatures');
  const elf = new Elf(binary);
  const reports = verifySignatures(elf, sigDir);
  console.log(formatReport(reports));
  const offsets = parseVTableOffsets(
    fs.readFileSync(path.join(sigDir, '..', 'VTableOffsets.linux.ini'), 'utf8'),
  );
  const vtables = checkVTables(elf, offsets, addresses(reports));
  vtables.push(
    checkDelegateVTable(elf, parseVTableLayout(fs.readFileSync(path.join(sigDir, '..', 'VTableLayout.ini'), 'utf8'))),
  );
  for (const v of vtables)
    console.log(
      `${v.ok ? 'verified' : 'FAILED  '}   ${v.name.padEnd(32)} 0x${v.offset.toString(16).padEnd(10)} ${v.note}`,
    );
  ok = usable(reports) && vtables.length === 5 && vtables.every(v => v.ok);
}
console.log(`${ok ? 'usable' : 'NOT usable'} (${Date.now() - started} ms)`);
process.exit(ok ? 0 : 1);
