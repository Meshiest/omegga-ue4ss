// A small x64 PE32+ image built in memory, for the PE reader and the Windows
// signature check: .text, .data (with a .bss tail) and .pdata, at the usual
// image base. Code is placed by RVA; each function gets a .pdata entry.

export const IMAGE_BASE = 0x140000000n;
export const TEXT = { rva: 0x1000, size: 0x1000, raw: 0x400 };
export const DATA = { rva: 0x2000, size: 0x2000, raw: 0x1400, rawSize: 0x200 };
const PDATA = { rva: 0x4000, size: 0x400, raw: 0x1600 };

export interface PeFunction {
  begin: number;
  end: number;
  /** a later part of a function, whose unwind info chains to its parent's */
  chained?: boolean;
}

export function buildPe(code: [rva: number, bytes: string | Buffer][], functions: PeFunction[]): Buffer {
  const file = Buffer.alloc(PDATA.raw + PDATA.size);
  file.write('MZ', 0, 'latin1');
  file.writeUInt32LE(0x80, 0x3c);
  const pe = 0x80;
  file.write('PE\0\0', pe, 'latin1');
  file.writeUInt16LE(0x8664, pe + 4);
  file.writeUInt16LE(3, pe + 6);
  file.writeUInt16LE(240, pe + 20);
  const opt = pe + 24;
  file.writeUInt16LE(0x20b, opt);
  file.writeBigUInt64LE(IMAGE_BASE, opt + 24);
  file.writeUInt32LE(16, opt + 108);
  const unwindAt = PDATA.rva + 0x200;
  file.writeUInt32LE(PDATA.rva, opt + 112 + 3 * 8);
  file.writeUInt32LE(functions.length * 12, opt + 116 + 3 * 8);

  const sections = [
    { name: '.text', vsize: TEXT.size, rva: TEXT.rva, rawSize: TEXT.size, raw: TEXT.raw, flags: 0x60000020 },
    { name: '.data', vsize: DATA.size, rva: DATA.rva, rawSize: DATA.rawSize, raw: DATA.raw, flags: 0xc0000040 },
    { name: '.pdata', vsize: PDATA.size, rva: PDATA.rva, rawSize: PDATA.size, raw: PDATA.raw, flags: 0x40000040 },
  ];
  sections.forEach((s, i) => {
    const h = opt + 240 + i * 40;
    file.write(s.name, h, 'latin1');
    file.writeUInt32LE(s.vsize, h + 8);
    file.writeUInt32LE(s.rva, h + 12);
    file.writeUInt32LE(s.rawSize, h + 16);
    file.writeUInt32LE(s.raw, h + 20);
    file.writeUInt32LE(s.flags, h + 36);
  });

  // unwind info: version 1, flags in the top 5 bits (UNW_FLAG_CHAININFO = 4)
  const plain = unwindAt;
  const chained = unwindAt + 4;
  file[PDATA.raw + (plain - PDATA.rva)] = 1;
  file[PDATA.raw + (chained - PDATA.rva)] = 1 | (4 << 3);
  functions.forEach((f, i) => {
    const at = PDATA.raw + i * 12;
    file.writeUInt32LE(f.begin, at);
    file.writeUInt32LE(f.end, at + 4);
    file.writeUInt32LE(f.chained ? chained : plain, at + 8);
  });

  for (const [rva, bytes] of code) {
    const b = typeof bytes === 'string' ? hex(bytes) : bytes;
    const s = rva >= DATA.rva ? DATA : TEXT;
    b.copy(file, s.raw + (rva - s.rva));
  }
  return file;
}

export const hex = (text: string) => Buffer.from(text.replace(/\s+/g, ''), 'hex');

/** A rel32 operand for an instruction at `insn` of `length` bytes reaching `target`. */
export function rel32(insn: number, length: number, target: number) {
  const b = Buffer.alloc(4);
  b.writeInt32LE(target - (insn + length));
  return b;
}
