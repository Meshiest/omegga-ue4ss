import { type Elf } from './elf';
import { hex } from './resolvers';

/**
 * Check the exact vtable offsets in overlay/VTableOffsets.linux.ini against a
 * binary. UE4SS calls and hooks these virtuals by slot, so a wrong slot means
 * hooking the wrong function; an AOB check can't catch it.
 *
 * The anchor is the UGameEngine vtable: the one slot holding the verified
 * GameEngineTick address. In it:
 * - ProcessConsoleExec is a thunk that tail-jumps into
 *   CallFunctionByNameWithArguments (that is its whole body)
 * - ProcessEvent opens by validating `this` through GUObjectArray:
 *   `mov eax, [rdi+0xc]` (InternalIndex) and a compare with NumElements
 *   (GUObjectArray+8)
 * InitializeStruct is checked in the vtables that share that ProcessEvent.
 */
export interface VTableCheck {
  name: string;
  offset: number;
  ok: boolean;
  note: string;
}

export function parseVTableOffsets(text: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/;.*$/, '').trim();
    const m = line.match(/^(\w+)\.(\w+)\s*=\s*(0x[0-9a-fA-F]+|\d+)$/);
    if (m) out.set(`${m[1]}.${m[2]}`, Number(m[3]));
  }
  return out;
}

/** Address points of vtables (slot 0) that hold `fn` at `offset`. */
function vtablesWith(elf: Elf, fn: number, offset: number): number[] {
  const needle = Buffer.alloc(8);
  needle.writeBigUInt64LE(BigInt(fn));
  const out: number[] = [];
  for (let at = elf.data.indexOf(needle); at >= 0; at = elf.data.indexOf(needle, at + 1)) {
    if (at % 8) continue;
    const slot = elf.vaddrOf(at);
    if (slot >= 0) out.push(slot - offset);
  }
  return out;
}

const slot = (elf: Elf, vtable: number, offset: number) =>
  Number(elf.data.readBigUInt64LE(elf.offsetOf(vtable + offset)));

export function checkVTables(
  elf: Elf,
  offsets: Map<string, number>,
  symbols: { GameEngineTick?: number; CallFunctionByNameWithArguments?: number; GUObjectArray?: number },
): VTableCheck[] {
  const checks: VTableCheck[] = [];
  const tickAt = offsets.get('UEngine.Tick');
  const tick = symbols.GameEngineTick;
  if (tickAt === undefined || tick === undefined) return checks;

  // the UGameEngine vtable and its subclasses' all hold Tick at the same slot;
  // a single match proves nothing about the others, so require at least one
  const vtables = vtablesWith(elf, tick, tickAt).filter(v => elf.isExecutable(slot(elf, v, 0)));
  checks.push({
    name: 'UEngine.Tick',
    offset: tickAt,
    ok: vtables.length > 0,
    note: vtables.length ? `GameEngineTick at slot ${tickAt / 8} of ${vtables.length} vtable(s)` : 'no vtable holds GameEngineTick there',
  });
  if (!vtables.length) return checks;
  const vt = vtables[0];
  const d = elf.data;

  const pce = offsets.get('UObject.ProcessConsoleExec');
  if (pce !== undefined && symbols.CallFunctionByNameWithArguments !== undefined) {
    const fn = slot(elf, vt, pce);
    const o = elf.offsetOf(fn);
    // `jmp rel32` within the first few bytes (an adjustor may come first)
    let target: number | undefined;
    for (let i = 0; i < 8 && target === undefined; i++)
      if (d[o + i] === 0xe9) target = fn + i + 5 + d.readInt32LE(o + i + 1);
    checks.push({
      name: 'UObject.ProcessConsoleExec',
      offset: pce,
      ok: target === symbols.CallFunctionByNameWithArguments,
      note: target === undefined ? `slot holds ${hex(fn)}, not a thunk` : `thunk to ${hex(target)}`,
    });
  }

  const pe = offsets.get('UObject.ProcessEvent');
  if (pe !== undefined && symbols.GUObjectArray !== undefined) {
    const fn = slot(elf, vt, pe);
    const o = elf.offsetOf(fn);
    const body = d.subarray(o, o + 0x40);
    const internalIndex = body.indexOf(Buffer.from([0x8b, 0x47, 0x0c]));
    // cmp eax, [rip+disp32] against NumElements
    let comparesCount = false;
    for (let i = 0; i + 6 <= body.length && !comparesCount; i++)
      if (body[i] === 0x3b && body[i + 1] === 0x05)
        comparesCount = fn + i + 6 + body.readInt32LE(i + 2) === symbols.GUObjectArray + 8;
    checks.push({
      name: 'UObject.ProcessEvent',
      offset: pe,
      ok: internalIndex >= 0 && comparesCount,
      note: `slot holds ${hex(fn)}${internalIndex >= 0 && comparesCount ? ', validates this through GUObjectArray' : ', not the ProcessEvent prologue'}`,
    });

    const init = offsets.get('UStruct.InitializeStruct');
    if (init !== undefined) checks.push(checkInitializeStruct(elf, fn, pe, init));
  }
  return checks;
}

/**
 * InitializeStruct(Dest, ArrayDim) opens by working out the stride,
 * PropertiesSize (`mov r32, [rdi+d]`) aligned to MinAlignment
 * (`movsx r32, word [rdi+d+4]`), and then zeroes Dest: `xor esi, esi` and a
 * call (memset). DestroyStruct, the next slot, works out the stride too but
 * zeroes nothing.
 */
function opensLikeInitializeStruct(elf: Elf, fn: number): boolean {
  const o = elf.offsetOf(fn);
  if (o < 0) return false;
  const body = elf.data.subarray(o, o + 0x60);
  // ModRM with mod 01 (disp8) and rm 111 (rdi), any register
  const rdiDisp8 = (modrm: number) => (modrm & 0xc7) === 0x47;
  const sizes = new Set<number>();
  for (let i = 0; i + 3 <= body.length; i++) if (body[i] === 0x8b && rdiDisp8(body[i + 1])) sizes.add(body[i + 2]);
  let stride = false;
  for (let i = 0; i + 4 <= body.length && !stride; i++)
    stride = body[i] === 0x0f && body[i + 1] === 0xbf && rdiDisp8(body[i + 2]) && sizes.has(body[i + 3] - 4);
  let zeroes = false;
  for (let i = 0; i + 2 <= body.length && !zeroes; i++)
    if (body[i] === 0x31 && body[i + 1] === 0xf6)
      for (let j = i + 2; j < Math.min(i + 12, body.length) && !zeroes; j++) zeroes = body[j] === 0xe8;
  return stride && zeroes;
}

/**
 * UStruct::InitializeStruct, which the bridge calls to build the transaction
 * actions it appends. Every UObject vtable holds the verified ProcessEvent; at
 * the InitializeStruct slot, UClass's and UScriptStruct's (and their
 * subclasses') hold UStruct's and UScriptStruct's own, both of which must open
 * like InitializeStruct. One slot off is DestroyStruct or CustomFindProperty.
 */
function checkInitializeStruct(elf: Elf, processEvent: number, processEventAt: number, at: number): VTableCheck {
  const found = new Set<number>();
  for (const vt of vtablesWith(elf, processEvent, processEventAt)) {
    const where = elf.offsetOf(vt + at);
    if (where < 0) continue;
    const fn = Number(elf.data.readBigUInt64LE(where));
    if (elf.isExecutable(fn) && opensLikeInitializeStruct(elf, fn)) found.add(fn);
  }
  return {
    name: 'UStruct.InitializeStruct',
    offset: at,
    ok: found.size >= 2,
    note: found.size
      ? `${[...found].map(hex).join(', ')} zero Dest by the struct's stride`
      : 'no UObject vtable holds an InitializeStruct there',
  };
}

/** A VTableLayout.ini's sections, each one's entries in order, comments dropped. */
export function parseVTableLayout(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let section: string[] | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/;.*$/, '').trim();
    const header = line.match(/^\[(.+)\]$/);
    if (header) out.set(header[1], (section = []));
    else if (line && section) section.push(line);
  }
  return out;
}

const FIELD_BASES: Record<string, string[]> = {
  FField: [],
  FProperty: ['FField'],
  FNumericProperty: ['FField', 'FProperty'],
  FMulticastDelegateProperty: ['FField', 'FProperty'],
  FObjectPropertyBase: ['FField', 'FProperty'],
};

/**
 * The offset UE4SS gives a field class's virtual from VTableLayout.ini on Linux:
 * the entry's index after the entries of the classes it derives from (each
 * counted without its __vecDelDtor), plus one slot past the class's own
 * __vecDelDtor for the second Itanium destructor.
 */
export function fieldVirtualOffset(layout: Map<string, string[]>, cls: string, fn: string): number | undefined {
  const own = layout.get(cls);
  const bases = FIELD_BASES[cls];
  if (!own || !bases) return undefined;
  const base = bases.reduce((n, b) => n + (layout.get(b)?.length ?? 1) - 1, 0);
  const at = (i: number) => (i === 0 ? 0 : (i + base) * 8);
  const index = own.indexOf(fn);
  if (index < 0) return undefined;
  const dtor = own.indexOf('__vecDelDtor');
  return dtor >= 0 && at(index) > at(dtor) ? at(index) + 8 : at(index);
}

/** `test rcx, rcx` within a function's first bytes: it checks its fourth argument first. */
const testsRcxFirst = (elf: Elf, fn: number) => {
  const o = elf.offsetOf(fn);
  return elf.data.subarray(o, o + 16).indexOf(Buffer.from([0x48, 0x85, 0xc9])) >= 0;
};

/**
 * Check the delegate virtuals the bridge binds Lua through, at the offsets UE4SS
 * derives from VTableLayout.ini. The inline delegate property's vtable holds
 * GetMulticastDelegate returning its argument (`mov rax, rsi; ret`), and
 * AddDelegate and RemoveDelegate, which test the property value first (null
 * means "find it in the container"). A layout one slot off puts
 * SetMulticastDelegate or ClearDelegate in their place, and the call frees a
 * pointer the engine never allocated. The slots count from the vtable's address
 * point, so that is checked too.
 */
export function checkDelegateVTable(elf: Elf, layout: Map<string, string[]>): VTableCheck {
  const cls = 'FMulticastDelegateProperty';
  const get = fieldVirtualOffset(layout, cls, 'GetMulticastDelegate');
  const add = fieldVirtualOffset(layout, cls, 'AddDelegate');
  const remove = fieldVirtualOffset(layout, cls, 'RemoveDelegate');
  const name = `${cls}.AddDelegate`;
  if (get === undefined || add === undefined || remove === undefined)
    return { name, offset: add ?? 0, ok: false, note: 'VTableLayout.ini has no FMulticastDelegateProperty layout' };

  const identity = Buffer.from([0x48, 0x89, 0xf0, 0xc3]);
  const returnsArg = new Set<number>();
  for (const fn of elf.functionStarts()) {
    const o = elf.offsetOf(fn);
    if (elf.data.subarray(o, o + 4).equals(identity)) returnsArg.add(fn);
  }

  let matches = 0;
  const d = elf.data;
  for (const s of elf.segments) {
    if (elf.isExecutable(s.vaddr)) continue;
    const first = s.offset + ((8 - (s.vaddr % 8)) % 8);
    for (let o = first; o + 8 <= s.offset + s.filesz; o += 8) {
      if (d.readUInt32LE(o + 4) !== 0 || !returnsArg.has(d.readUInt32LE(o))) continue;
      const vt = s.vaddr + (o - s.offset) - get;
      const at = (offset: number) => {
        const where = elf.offsetOf(vt + offset);
        const fn = where < 0 ? 0 : Number(d.readBigUInt64LE(where));
        return elf.isExecutable(fn) ? fn : undefined;
      };
      // the address point: an offset-to-top of 0 and an RTTI word that is not code
      // before it, or a shifted layout lines up with the same vtable a slot away
      const before = (n: number) => {
        const where = elf.offsetOf(vt - n);
        return where < 0 ? undefined : Number(d.readBigUInt64LE(where));
      };
      const rtti = before(8);
      if (before(16) !== 0 || rtti === undefined || elf.isExecutable(rtti) || at(0) === undefined) continue;
      const a = at(add);
      const r = at(remove);
      if (a !== undefined && r !== undefined && a !== r && testsRcxFirst(elf, a) && testsRcxFirst(elf, r)) matches++;
    }
  }
  return {
    name,
    offset: add,
    ok: matches > 0,
    note: matches
      ? `GetMulticastDelegate at 0x${get.toString(16)}, AddDelegate and RemoveDelegate after it, in ${matches} vtable(s)`
      : 'no vtable holds the delegate virtuals at the VTableLayout.ini slots',
  };
}
