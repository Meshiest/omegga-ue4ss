# BrickadiaBridge game-function patterns on Windows

main.cpp finds six unreflected game functions and data by their code. Linux has
clang patterns; these are the Windows ones, for the dedicated server exe
(`BrickadiaServer-Win64-Shipping.exe`). The exe is built with clang-cl, so it uses the
Win64 calling convention (rcx, rdx, r8, r9, then the stack) and the MSVC C++ ABI: one
vtable slot per virtual destructor, the scalar deleting destructor. Every function has a
`.pdata` entry, so `RtlLookupFunctionEntry` gives the start of the function holding any
address.

Each function was identified by its strings, callers and call shape, with the Linux code
as the reference, and each pattern was counted over the exe's whole `.text` section.
The RVAs are this exe's, for orientation; nothing uses them. At startup the mod logs where it found each one (`[BrickadiaBridge] ... at`).

## 1. Custom event dispatcher (`find_dispatcher`)

`dispatch(UBRRegistry*, FName name, int32 target, const ResolvedHandle* sender, payload*)`,
RVA 0x640C9A0.

- Confirmed by:
  - Its only caller is the Send Custom Event gate's execution, which passes the gate's name
    and target fields, its resolved sender handle and a stack payload. The dispatcher
    destroys the payload itself (MSVC's rule for arguments passed by value).
  - Its sender check loads the class named `BrickComponentType_Exec_SendCustomEvent`, and its
    receiver check loads `BrickComponentType_Event_Custom`.
  - Its enqueue callee has no other caller.
  - Its opening checks are the Linux ones in Win64 registers:
    `cmp byte [rcx+X],0; je; cmp dword [rcx+Y],3; je; test rdx,rdx; je`, with a stack load
    between the first two.
- Pattern, **1 match**, at the function start + 0x24 (+0x2A in EA3):
  `80 B9 ?? ?? 00 00 00 0F 84 ?? ?? ?? ?? 48 8B ?? 24 ?? ?? ?? ?? 83 B9 ?? ?? 00 00 03 74 ?? 48 85 D2 74`
- The function starts with `41 57` (push r15), not `55`, so the Linux backward search for
  `CC 55` doesn't apply. The start comes from `RtlLookupFunctionEntry` instead.

## 2. Dispatcher internals (`find_dispatcher_parts`)

The EA4 bot AI update reworked the dispatcher: the caller now passes the sender already
resolved, and the dispatcher resolves each receiver handle inline instead of calling a
resolve function, so fixed offsets no longer work. The bridge decodes the dispatcher with
Zydis (linked through PolyHook) up to its `int3` padding and finds each part by what its
instructions do. Linux uses the same code with SysV registers.

| What | Found as | Windows (Linux) |
| --- | --- | --- |
| ready check | first `cmp byte [rcx+X], 0` | X = 0x49C (0x724) |
| state check | first `cmp dword [rcx+Y], 3` | Y = 0x498 (0x720) |
| sender is resolved | `mov r64, [r9+0x14]` (Linux `[rcx+0x14]`): the handle | |
| receiver map | the register whose first qword is added to a found index (`add r64, [M]`), traced back to how it was built (below) | [registry+0x568]+0x110 (0x690) |
| inline resolve | a load of the component storage global, `+0xFFF0` (stride) and `+0xFFF8` (reciprocal) reads, `test byte [slot+6], 1` | |
| receiver class | `BrickComponentType_Event_Custom`, found by name, at its last use in the code (`lea` of cls+0x30 on Windows, of cls on Linux) | |
| enqueue | the first direct call after that use | RVA 0x5591250 |
| ResolvedHandle | the `lea reg, [rsp+R]` just before that call; stores of 8, 8, 4 and 8 bytes at R, R+8, R+0x10, R+0x14 | |
| type table | the last rip-relative qword load before the class use, other than the storage | RVA 0xA23B730 |

- The receiver map was a registry field (`lea M, [registry+Z]`, Z = 0x698), and now sits in
  an object the registry points to: `mov edi, 0x110; add rdi, [registry+0x568]`. The bridge
  accepts both, and also `mov B, [registry+P]; lea M, [B+Z]` and `mov M, [registry+P];
  add M, Z`. When the map is behind a pointer, a null pointer means no receivers.
- A `ResolvedHandle` is `{ registry, type object, u32 brick, u64 handle }` (packed to 4, so
  the handle is at +0x14 and its valid bit is bit 0 of +0x18).
- Each receiver handle resolves through `component_data` (the storage the dispatcher reads is
  the one `component_storage` finds), skipping slots whose byte at +6 has bit 0 set. The slot's
  u16 at +4 indexes the type table (`+0x10` data, `+0x18` count), and the type object must
  pass the inline IsA check against the receiver class.
- `enqueue(rcx = type object, rdx = const ResolvedHandle*, r8 = payload)`.
- The receiver map and payload layouts are unchanged and match Linux:
  - Elements are 0x48 bytes: key FName at +0, bGlobal at +8, scope at +0xC, the targets at
    +0x30, the entry id at +0x40.
  - Target entries are 0x18 bytes.
  - The payload is 0x158 bytes, with the entry id at +0x150.

## 3. Transaction get-or-create (`find_tx_get`)

RVA 0x5B45090. It returns Self+0x20, or 0 once Self+0x28 (executed) is set.

- Confirmed by:
  - It has 24 callers, one per BRLuauTransactionLibrary Record* body.
  - RecordSetEntityColor's exec thunk calls its record body, whose first call is this
    function, which is the depth-1 search the code already makes.
- Check: `56 57 48 81 EC` (push rsi; push rdi; sub rsp, imm32) at +0, and `80 79 28 00`
  (cmp byte [rcx+0x28],0) at **+0x1B** (Linux: +10).
- The prologue and check as one pattern match **1 time** in `.text`, so a junk call target
  can't pass:
  `56 57 48 81 EC ?? ?? ?? ?? 48 8B 05 ?? ?? ?? ?? 48 31 E0 48 89 84 24 ?? ?? ?? ?? 80 79 28 00`
- The transaction and page offsets match Linux.
- **`__tx_finish` uses vtable slot 2** (Linux: 3). In all 24 action vtables:
  - [0] the scalar deleting destructor
  - [1] the struct getter
  - [2] the "has references to fix up" bool: `xor eax,eax; ret` for most actions, and
    `mov al,1; ret` for the one whose record function always sets page+0x16
  - [3] the action's work
  - [4] a no-op

## 4. Component storage (`component_storage`)

In BRLuauComponentLibrary:GetType's exec thunk (RVA 0x5B1C1A0), at +0xD5:
`4C 8D 05 <disp32>` (lea r8,[rip+storage]) followed by `49 8B 8C C8 C0 00 00 00`
(mov rcx,[r8+rcx*8+0xC0]).

- The registers differ from Linux (`lea rsi` / `mov rdx,[rsi+rdx*8+0xC0]`), so the bytes are
  per platform.
- **1 match** in the thunk's first 0x400 bytes. The shape appears 43 times in `.text`, and
  every one loads the same global (RVA 0xA685940), which the dispatcher and resolve also use.
- The page bitmap, generation, stride and reciprocal math in `component_data` match the
  Windows code.

## 5. HasPermission (`find_has_permission`)

The implementation is RVA 0x5848150 (185 callers, 4 tail jumps).

- Since the EA4 bot AI update Linux has the same shape, so both platforms use this rule.
- The first `E8` in BRPlayerState:HasPermission's exec thunk
  (RVA 0x5848020) calls FGameplayTag's struct getter (2,628 callers), which steps the
  parameter. The implementation is the call at thunk + 0xBC, with rcx = this and rdx = the
  tag by value. Its bool result is stored straight after the call with `88 06`
  (mov [rsi],al).
- Rule: take the first `E8` followed (after an optional REX byte) by `88` with
  modrm mod 00 and reg al. **1 call** in the thunk's first 0x200 bytes matches.

## 6. Component port maps (`find_port_maps`)

A component type object keeps its input and output ports in two dense maps of
`{ FName, descriptor }` (elements, then Num and Max). EA4 has them at type +0x190 (inputs,
0xB0-byte elements) and +0x1A0 (outputs, 0x58-byte elements), on both platforms; they moved
by 0x10 in the bot AI update. The offsets come from
`BRRegistry::IsComponentWirePortRefValid(PortRef, bAsOutput)`, RVA 0x63E3620:

- Its UFunction's thunk calls it and stores the bool result straight after the call
  (`mov [rsi], al`; Linux `mov [rbx], al`): the first direct call followed by a byte store
  of `al`.
- It resolves the ref's component inline through the component storage (§4), which confirms
  the function, then reads the type object from the type table.
- It tests `bAsOutput` (`test r8b, r8b`; Linux `test dl, dl`, both the third argument) and
  branches with `je`. Each path adds the map offset to the type object and passes it as the
  first argument (rcx, Linux rdi) to that map's find:
  `je L; add rsi, 0x1A0; ...; mov rcx, rsi; call find` and `L: add rsi, 0x190; ...`.
- Rule: the `je` target's first `add r64, imm` is the inputs, the fall-through's the outputs
  (swapped for `jne`). Each add must be a nonzero multiple of 8 below 0x1000, its register
  must be moved into the first argument register before the find call, and the two must
  differ.
- `__port_maps()` returns both offsets, and the mod logs them at startup
  (`component port maps at type +0x190 (inputs) +0x1a0 (outputs)`).

## Shared references (`release_wirestring`)

- The MSVC reference controller's vtable is [0] DestroyObject, [1] scalar deleting
  destructor; Itanium has [0] DestroyObject, [1] destructor, [2] deleting destructor.
- The game drops a weak reference with
  `lock dec dword [rcx+0xC]; jne; mov rax,[rcx]; mov rax,[rax+8]; mov edx,1; call`,
  which appears at 4,332 sites. So on Windows the last weak reference calls `vtable[1](controller, 1)`.
- The shared count is at +8 and the weak count at +0xC, as on Linux.

## Voice routing (Lua, `voice.lua`)

The voice routing function (`__voice_route`, `__voice_capture`) is located by Lua
(BR.voice), not by main.cpp, from the voice channel's ReceivedBunch:

- ReceivedBunch was UBRVoiceChannel's vtable **slot 89** (Linux: 91, 90 in EA4), RVA 0x589DFD0.
  The slot moves, so BR.voice searches every virtual UBRVoiceChannel overrides (those that
  differ from `Default__Channel`'s vtable) for the call below and needs all hits to agree on the
  target. EA4's Linux server has two such overrides, both calling the routing function.
- It calls the routing function (RVA 0x589E740, right after it) once, as
  `mov eax,[rsp+0x50]; mov r9,[rsp+0x30]; mov [rsp+0x20],eax; lea r8,[rsp+0x60]; call`:
  rcx the world, rdx the talker, r8 the frame, r9 the sample position, and the talk
  burst on the stack. That is the Win64 form of the C++ signature main.cpp declares,
  so `__voice_route` and the capture detour need no Windows code.
- Confirmed by: its first call is HasPermission (section 5) on the talker, as on Linux.
- Pattern (without the call's displacement), **1 match** in ReceivedBunch:
  `8B 44 24 50 4C 8B 4C 24 30 89 44 24 20 4C 8D 44 24 60 E8`
