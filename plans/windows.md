# omegga-ue4ss on Windows

Status (2026-11-26, nothing committed or pushed):

| Milestone | State |
| --- | --- |
| W1 UE4SS for 5.9 | **done.** Upstream RE-UE4SS main 23dd3b17 (v4.0.0) + the brickadia commit, on branch `brickadia-ue59` in the worktree `RE-UE4SS/.claude/worktrees/ue59`. UEPseudo 029670f + the compact-TSet patch (it fits UEPseudo fbb4fdd..52b7a8c) + 5.9 defaults. In a server copy: every required signature found, all Lua markers (load, world, 3 ticks), `quit` exit 0 in 0.4 s. Binaries and patches in `.scratch/ue59/`. |
| W6 keys/assets | platform-aware keys, per-asset sha256, .gitattributes, CI matrix + a `runtime-windows` job (continue-on-error while `native/build.ps1` is a stub) |
| W2-W5, W7 | not started |

The spike's evidence is in `.scratch/spike/` (git-ignored through `.git/info/exclude`).

Goal: the plugin runs the Brickadia **Windows** dedicated server under UE4SS,
with the same features as on Linux (Lua and C++ mods, the bridge to omegga
plugins), started by omegga 1.24 on Windows. Linux keeps working unchanged.

## 1. What the spike showed (the current br-main build, a copy of the server install)

| Question | Answer |
| --- | --- |
| Does the proxy load? | Yes. The server exe imports `dwmapi.dll`, so a `dwmapi.dll` proxy next to it loads, and UE4SS starts about 1 s after launch. No anti-cheat or integrity check. |
| Signatures from `Win64.zip` against the **server** exe | 6 of 7 match: CallFunctionByNameWithArguments, FName_Constructor, FName_ToString, ProcessLocalScriptFunction (1 match each), GMalloc (3 matches, same global), GUObjectArray (6 matches, same global). **StaticConstructObject: 0 matches** (1 in the client exe, so the zip was made from the client). |
| UE4SS build on this machine | `RE-UE4SS/Binaries` (2026-10-07) supports engines up to 5.7. The zip's settings say 5.8, so they need a newer UE4SS build. |
| Lua | Ran once both blockers were bypassed (a stand-in StaticConstructObject signature and version 5.7): both load and post-world markers printed. The stand-in then crashed the server, because UE4SS hooks that function. |
| Headless settings | `ConsoleEnabled=0` (otherwise UE4SS takes over stdout), `GuiConsoleEnabled=0`, `GuiConsoleVisible=0`, `HookGameViewportClientTick=0`, `EnableHotReloadSystem=0`, `EnableDumping=0` (its crash handler shows a message box, which would hang a hidden server). Diff: `.scratch/spike/UE4SS-settings.headless.diff`. |
| Quit | With UE4SS loaded (stuck at its fatal error), `quit` is accepted and the engine logs a normal exit, then the process hangs about 60 s and exits 0xC0000005. Without UE4SS: exit 0 in 249 ms. Retest once UE4SS initializes cleanly. |
| Trap | If the proxy can't load `UE4SS.dll`, it shows a message box. A hidden server would hang on it, so the proxy must fail silently. |

## 2. Linux-only pieces (from the code map)

- **Launch:** `bin/launch.sh` / `run_ue4ss.sh` preload `libUE4SS.so` and exec the game, so the pid stays the same. Windows has no exec (decision D1).
- **Binary checks:** `src/elf.ts` (non-PIE ELF64, `.eh_frame_hdr`, `.dynsym`), pinned absolute signatures (`sigfile.ts`), and the resolvers' SysV/clang anchors (`resolvers.ts`). Windows needs a PE reader (sections, `.pdata`), AOB signatures under ASLR, and MSVC anchors.
- **Vtables:** `vtables.ts` uses Itanium slots and a SysV `this` check, and the `VTableOffsets.linux.ini` loader is `#ifdef __linux__` only. `prepare.ts:214` requires 3 vtable checks, so on Windows it would always start without UE4SS.
- **Overlay:** the Linux FProperty fix (ArrayDim/ElementSize at 0x2C/0x30) is wrong on Windows (0x30/0x34). The Win64.zip data is the starting point; it has no GameEngineTick or ConsoleManager signature (GameEngineTick is required by `verify.ts`).
- **The BrickadiaBridge mod** (`native/BrickadiaBridge`):
  - `dl_iterate_phdr` and `<link.h>`.
  - Five groups of Linux/clang byte patterns for game functions (`main.cpp:401, 421, 599-609, 747, 1261`).
  - `__atomic_*`, visibility exports, `allocator.cpp` (ELF interposition only), and `-static-libstdc++ -Bsymbolic`.
- **Bridge:** `socket.cpp` is AF_UNIX with eventfd, poll, SO_PEERCRED and accept4. Node's `net` maps a path to a named pipe on Windows (decision D2).
- **prepare.ts:** a `'dir'` symlink (needs admin on Windows; a junction doesn't), replacing a DLL the game has mapped (EPERM on Windows), and `SOCKET_PATH_MAX`.
- **Lua:** `config.lua:29` uses `os.execute("mkdir -p")`; `server.lua:38` reads `/proc/self/cmdline`.
- **Runtime:** keys (`runtime-keys.ts`) and asset names have no platform; there's no hash check after download; there's no `.gitattributes`, so a CRLF checkout changes the keys.
- **CI:** ubuntu only; the build clones the Epic-gated UEPseudo over SSH (`GH_REPO_SSH`).
- **Tests:** `interop.test.ts` uses a filesystem socket, `.so` is hardcoded in two tests, and `verify.test.ts` uses ELF.

## 3. Milestones

Every exit criterion is checkable by a command. Test servers are unlisted, with
a password and on port 7791. The shared install under
`%LOCALAPPDATA%\omegga\steam_installs` is modified only by the plugin's own
install step (D1), never by a test.

**W1. A UE4SS build for 5.9 on Windows** (needs B1 and D3)
- Bring the `brickadia` RE-UE4SS fork up to a UE4SS that supports 5.8/5.9, with the compact-TSet UEPseudo diff, and build `Game__Shipping__Win64` with xmake.
- Make a StaticConstructObject signature from the **server** exe (B2). First confirm that the client match really is StaticConstructObject: it has one caller, which is unusual.
- Exit:
  - In a server copy, UE4SS initializes with every required signature found.
  - A Lua marker prints on load, after the world loads, and on 3 ticks.
  - `quit` exits 0 within 10 s, with 0 Brickadia processes left.

**W2. The bridge over a named pipe** (D2)
- `socket.cpp` on Windows: a named-pipe server with a current-user DACL and `PIPE_REJECT_REMOTE_CLIENTS`, keeping the same line protocol.
- `bridge.ts`: a `\\.\pipe\omegga-ue4ss-<hash of data dir>` name on Windows; Linux unchanged.
- Exit: `interop.test.ts` passes on Windows and Linux; 10,000 round trips with 0 lost or reordered messages.

**W3. Install and launch on Windows** (D1)
- `prepare.ts` on Windows:
  - Install the proxy (inert unless `OMEGGA_UE4SS_DIR` is set, and silent if UE4SS.dll is missing).
  - Install the headless settings template and the Windows overlay.
  - Use a junction rather than a symlink.
  - Replace DLLs without renaming over a loaded file.
- `doc.json`: a per-platform `launch.wrapper` (Linux only, under D1(a)), or the injector exe under D1(b).
- Lua: a portable `mkdir`, and the command line without `/proc`.
- `plugin.json`: `"os": ["linux", "windows"]`.
- Exit:
  - On Windows, `omegga` with the plugin starts the server with UE4SS ready.
  - `/lua exec return 1 + 1` answers 2.
  - Stopping exits 0, with 0 processes left.
  - Another server sharing the same install, but without the plugin, starts with no UE4SS.

**W4. BrickadiaBridge mod on Windows**
- Port the five hook groups to MSVC patterns on the server exe.
- Replace `dl_iterate_phdr` with the PE module and section ranges.
- Use `__declspec(dllexport)` and MSVC atomics, and drop `allocator.cpp` on Windows.
- Build it with xmake next to UE4SS.
- Exit: `tools/acceptance.ts` passes on the Windows server (bricks, players, components, events), as it does on Linux.

**W5. Signature check on Windows start**
- Add `src/pe.ts`.
- On Windows, the start check verifies that each required AOB signature resolves to exactly one function in the exe about to launch (or to one global, for the multi-match globals). If not, the server starts without UE4SS and the reason goes into `data/UE4SS/signatures.txt`.
- Skip the Linux vtable checks on Windows (UE4SS uses the VTableLayout data there).
- Automatic fix-up of moved signatures, as `resolvers.ts` does on Linux, is a stretch goal.
- Exit:
  - On the current br-main build the check passes.
  - A signature corrupted on purpose makes the server start without UE4SS and names that signature.

**W6. Runtime release and CI**
- Put the platform in the runtime keys and asset names (`UE4SS-win64-<key>.dll`, `BrickadiaBridge-win64-<key>.dll`, the proxy).
- Add `.gitattributes` (`* text eol=lf`) so keys don't depend on the checkout.
- Check each artifact's sha256 after download.
- CI:
  - A `windows-latest` runtime job (MSVC, xmake, the `GH_REPO_SSH` UEPseudo clone, a cache keyed by the ue4ss key).
  - The test job runs on both ubuntu and windows.
- Exit:
  - CI is green on both systems.
  - The `runtime` release has the win64 assets.
  - `setup.sh`, run through omegga's bash sandbox on Windows, downloads and installs them.

**W7. Docs:** README (Windows install, what differs), docs/linux.md, and a docs/windows.md companion.

W1 blocks everything that runs UE4SS. W2 and W6's key/asset work can start now,
in parallel.

## 4. Decisions

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | How UE4SS gets into the Windows game | **(a)** A `dwmapi.dll` proxy next to the server exe, as on the user's clients, inert unless `OMEGGA_UE4SS_DIR` is set. Same pid, no omegga changes, other servers on that install unaffected. It writes one file into the Steam install. **(b)** A launch-wrapper .exe that injects UE4SS.dll: the install stays untouched, but the game gets a different pid, so omegga's remote-console pid match, quit and kill all need changes. Recommend (a). |
| D2 | Bridge transport on Windows | A named pipe with a current-user DACL and reject-remote (keeps the same-user check). Not loopback TCP plus a token. |
| D3 | ~~Which UEPseudo base~~ | **Answered:** its pre-image blobs match UEPseudo main fbb4fdd (2026-10-17) through 52b7a8c; applied to 029670f. |
| D3-old | Which UEPseudo base the compact-TSet diff applies to | It's in neither local tree (the tc-imba linux-port; the RE-UE4SS submodule at b2e876d has no `ScriptContainerLayout.hpp`). Needs the user. |
| D4 | One UE4SS base for both systems, or two | Two for now (tc-imba linux-port on Linux, the `brickadia` fork on Windows), with the platform in the keys; unify later. |

## 5. Blockers that need the user

- ~~B1~~ **solved:** rebuilt from upstream main.
- (was) **B1:** where the UE4SS build that `Win64.zip` was made for lives (it supports 5.8+), or which upstream commit to rebase the `brickadia` fork onto.
- ~~B2~~ **solved:** the zip's "StaticConstructObject" was a GPU adapter picker. The real function is at client 0x8DA550 / server 0x8D6240, and the new AOB matches once in both exes.
- (was) **B2:** a server-exe StaticConstructObject signature. Derived from the client function, after confirming that function's identity.
- ~~B3~~ **resolved:** with UE4SS initialized, quit exits 0 in 0.4 s.
- (was) **B3:** the quit hang (about 60 s, then 0xC0000005) with UE4SS loaded. Retest after W1; if it persists, make omegga's 10 s quit timeout the safety net and report it upstream.
