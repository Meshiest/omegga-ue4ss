import fs from 'node:fs';

interface Section {
  name: string;
  /** relative virtual address */
  rva: number;
  vsize: number;
  /** file offset of its raw data */
  offset: number;
  rawSize: number;
  characteristics: number;
}

const IMAGE_FILE_MACHINE_AMD64 = 0x8664;
const PE32_PLUS = 0x20b;
const IMAGE_SCN_MEM_EXECUTE = 0x20000000;
const IMAGE_SCN_MEM_WRITE = 0x80000000;
const IMAGE_DIRECTORY_ENTRY_EXCEPTION = 3;
const UNW_FLAG_CHAININFO = 0x4;

/**
 * A 64-bit Windows executable (PE32+), read whole. The server exe is loaded at
 * a random base (ASLR), so everything here is a relative virtual address (RVA),
 * as UE4SS's signature results are relative to the module once it subtracts
 * the base.
 */
export class Pe {
  readonly data: Buffer;
  readonly imageBase: bigint;
  readonly sections: Section[];
  readonly #exception: { rva: number; size: number };
  #functionStarts: Uint32Array | null = null;

  constructor(readonly path: string, data?: Buffer) {
    this.data = data ?? fs.readFileSync(path);
    const d = this.data;
    if (d.length < 0x40 || d.readUInt16LE(0) !== 0x5a4d) throw new Error(`${path} is not a Windows executable`);
    const pe = d.readUInt32LE(0x3c);
    if (pe + 24 > d.length || d.readUInt32LE(pe) !== 0x00004550) throw new Error(`${path} has no PE header`);
    if (d.readUInt16LE(pe + 4) !== IMAGE_FILE_MACHINE_AMD64) throw new Error(`${path} is not an x64 executable`);
    const count = d.readUInt16LE(pe + 6);
    const optSize = d.readUInt16LE(pe + 20);
    const opt = pe + 24;
    if (d.readUInt16LE(opt) !== PE32_PLUS) throw new Error(`${path} is not a PE32+ image`);
    this.imageBase = d.readBigUInt64LE(opt + 24);
    const dirs = d.readUInt32LE(opt + 108);
    this.#exception =
      dirs > IMAGE_DIRECTORY_ENTRY_EXCEPTION
        ? {
            rva: d.readUInt32LE(opt + 112 + IMAGE_DIRECTORY_ENTRY_EXCEPTION * 8),
            size: d.readUInt32LE(opt + 116 + IMAGE_DIRECTORY_ENTRY_EXCEPTION * 8),
          }
        : { rva: 0, size: 0 };
    this.sections = [];
    for (let i = 0; i < count; i++) {
      const s = opt + optSize + i * 40;
      this.sections.push({
        name: d.toString('latin1', s, s + 8).replace(/\0+$/, ''),
        vsize: d.readUInt32LE(s + 8),
        rva: d.readUInt32LE(s + 12),
        rawSize: d.readUInt32LE(s + 16),
        offset: d.readUInt32LE(s + 20),
        characteristics: d.readUInt32LE(s + 36),
      });
    }
  }

  section(name: string): Section | undefined {
    return this.sections.find(s => s.name === name);
  }

  #sectionAt(rva: number) {
    return this.sections.find(s => rva >= s.rva && rva < s.rva + (s.vsize || s.rawSize));
  }

  /** File offset of an RVA, or -1 when it isn't backed by the file (.bss, say). */
  offsetOf(rva: number): number {
    const s = this.#sectionAt(rva);
    if (!s || rva - s.rva >= Math.min(s.rawSize, s.vsize || s.rawSize)) return -1;
    return s.offset + rva - s.rva;
  }

  rvaOf(offset: number): number {
    for (const s of this.sections)
      if (offset >= s.offset && offset < s.offset + s.rawSize) return s.rva + offset - s.offset;
    return -1;
  }

  /** File ranges of the executable sections, where UE4SS scans for signatures. */
  codeRanges(): { start: number; end: number }[] {
    return this.sections
      .filter(s => s.characteristics & IMAGE_SCN_MEM_EXECUTE)
      .map(s => ({ start: s.offset, end: s.offset + Math.min(s.rawSize, s.vsize || s.rawSize) }));
  }

  isExecutable(rva: number): boolean {
    return ((this.#sectionAt(rva)?.characteristics ?? 0) & IMAGE_SCN_MEM_EXECUTE) !== 0;
  }

  /** In a writable section: where globals (.data, with its .bss tail) live. */
  isWritable(rva: number): boolean {
    const s = this.#sectionAt(rva);
    return !!s && (s.characteristics & IMAGE_SCN_MEM_WRITE) !== 0;
  }

  /** The int32 at an RVA; throws when the file doesn't hold it. */
  i32(rva: number): number {
    const at = this.offsetOf(rva);
    if (at < 0 || at + 4 > this.data.length) throw new Error(`0x${rva.toString(16)} is not in the file`);
    return this.data.readInt32LE(at);
  }

  /**
   * Every function entry, sorted, from the exception directory (`.pdata`):
   * x64 code that touches the stack must have an unwind entry, so every
   * function with a prologue is listed. Entries whose unwind info chains to a
   * parent describe a later part of a function, not an entry, and are left out.
   */
  functionStarts(): Uint32Array {
    if (this.#functionStarts) return this.#functionStarts;
    const { rva, size } = this.#exception;
    const at = rva ? this.offsetOf(rva) : -1;
    if (at < 0 || !size) throw new Error('no exception directory (.pdata)');
    const d = this.data;
    const starts: number[] = [];
    for (let p = at; p + 12 <= at + size && p + 12 <= d.length; p += 12) {
      const begin = d.readUInt32LE(p);
      const unwind = d.readUInt32LE(p + 8);
      if (!begin) continue;
      const u = this.offsetOf(unwind);
      if (u >= 0 && (d[u] >> 3) & UNW_FLAG_CHAININFO) continue;
      starts.push(begin);
    }
    this.#functionStarts = Uint32Array.from(starts).sort();
    return this.#functionStarts;
  }

  isFunctionStart(rva: number): boolean {
    const s = this.functionStarts();
    let lo = 0;
    let hi = s.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (s[mid] === rva) return true;
      if (s[mid] < rva) lo = mid + 1;
      else hi = mid - 1;
    }
    return false;
  }
}

/** True when the file starts like a Windows executable (`MZ`). */
export function isPeFile(file: string): boolean {
  const fd = fs.openSync(file, 'r');
  try {
    const head = Buffer.alloc(2);
    return fs.readSync(fd, head, 0, 2, 0) === 2 && head.readUInt16LE(0) === 0x5a4d;
  } finally {
    fs.closeSync(fd);
  }
}
