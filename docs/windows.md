# UE4SS on the Windows server

How the plugin runs UE4SS on `BrickadiaServer-Win64-Shipping.exe`, and where that differs from
Linux ([linux-port.md](linux-port.md)). The README's [Windows](../README.md#windows) section
has the short version.

## Loading

omegga spawns the exe directly on Windows, so the game's pid is the one omegga started and
there is no launch wrapper (`doc.json` names `bin/launch.sh` for Linux only). The exe imports
`dwmapi.dll`, and Windows looks for it next to the exe first, so a proxy there is loaded with
the game. It forwards every export to the system `dwmapi.dll`, and in `DllMain` loads
`%OMEGGA_UE4SS_DIR%\UE4SS.dll` when that variable is set and the file exists. It never shows a
message box: the server has no desktop, and a dialog would hang it. Problems go to the debugger
output and to `proxy.log` in the UE4SS folder.

`doc.json` sets `OMEGGA_UE4SS_DIR` to `${dataDir}/UE4SS`, so only servers that run this plugin
get UE4SS, even though all servers of one install load the same proxy. UE4SS reads its settings,
signatures and layout files from the folder its DLL is in, which is `data/UE4SS/`.

## Start check and the ready switch

`prepare()` (`src/prepare.ts`) runs before every launch, also after a crash restart, since
omegga reloads its plugins before each start:

1. Remove `data/UE4SS/UE4SS.dll` and `ready`. When the plugin is reloaded into a running game,
   the game has the DLL loaded and it stays; the next start prepares again first.
2. Copy the Windows overlay (`overlay/windows/`: settings, `MemberVariableLayout.ini`,
   `VTableLayout.ini`), link `data/Mods/shared/omegga` to the plugin's Lua with a junction (a
   directory symlink needs admin rights or developer mode), and create `data/LuaConfig`, which
   `BR.config` writes to but can't create from Lua on Windows.
3. Install the bridge's `main.dll` and the proxy (see below).
4. Check every signature in `overlay/windows/UE4SS_Signatures/` against the exe
   (`src/pe.ts`, `verifyPeSignatures` in `src/verify.ts`), and write `data/UE4SS/signatures.txt`.
5. When everything checked out and the exe is still the one checked (size and time), copy
   `UE4SS.dll` in and write `ready`. Otherwise `UE4SS.dll` stays absent and the game starts
   without UE4SS.

The signature check reads the PE sections, scans every executable section as UE4SS does, and
evaluates each hit with the file's `OnMatchFound`, parsed rather than run: straight-line
`local x = ...` arithmetic with `DerefToInt32`, or the crawl back to the `CC CC CC CC` padding
before a function. Each signature must give one address: a function entry listed in `.pdata`
(entries whose unwind info chains to a parent are later parts of a function and don't count),
or for a global an address in a writable section. GMalloc and GUObjectArray match every place
that uses the global; that's fine when every hit gives the same address. Addresses are RVAs,
since the exe loads at a random base. There's no anchor resolver as on Linux, so a signature
that misses is reported as needing a new one rather than fixed up, and UE4SS stays off.

Linux's `VTableOffsets.linux.ini` check doesn't apply: UE4SS on Windows takes its virtual
function slots from `VTableLayout.ini`.

## Replacing DLLs

Windows can't delete or rename over a DLL a process has loaded. `installBinary` writes the new
file beside the old (`<name>.new-<pid>`), deletes the old one, and renames the new one into the
free name. If the old one is loaded the delete fails, so the new copy is dropped, the old one
stays, and the plugin warns. It never moves a loaded DLL aside, which would leave servers of one
install running different builds. For the proxy that means an update waits until no server of
that install runs; for `UE4SS.dll` and `main.dll`, until this server's game has stopped.

## Headless settings

`overlay/windows/UE4SS-settings.ini` turns off everything that needs a desktop:
`ConsoleEnabled`, `GuiConsoleEnabled` and `GuiConsoleVisible` (the console would also take over
the game's stdout, which omegga reads), `EnableDumping` (its crash handler shows a message box),
`HookGameViewportClientTick` and `EnableHotReloadSystem`.

## Lua

- `BR.server.world()` reads the command line from `/proc/self/cmdline` on Linux; on Windows it
  asks the engine (`KismetSystemLibrary:GetCommandLine()`).
- `BR.config` creates its folder with `mkdir -p` on Linux only; on Windows the plugin creates it.
- A name prints as it was first spelled in that build, and FNames compare without case, so
  some fields print differently on the two systems (`ElementID` on Linux, `ElementId` on
  Windows). BR reads parameter layouts and returned structs in any case (`I.layout`,
  `I.field` in `internal.lua`), so Lua code can keep one spelling.
- `BR.voice` finds the voice routing call in the voice channel's ReceivedBunch, which is a
  different vtable slot with a different call shape on each system
  ([windows-patterns.md](../native/windows-patterns.md#voice-routing-lua-voicelua)).

## Crash reports

On both systems omegga adds `-nocrashreports` and
`-AllowCustomArchivesAndDisableCrashReporterForVersion=CL<cl>` on every start, because the
plugin's doc.json `launch` block has `crashReports: false`. The changelist comes from the exact
exe omegga starts, so no plugin code needs to know it.

## While the Lua mods start

UE4SS starts the Lua mods on its own thread, about a second after the first map loads, while
the game thread runs on. A bridge hook (a tick, a hooked call, a delegate) that called into a
mod's Lua state then would run that state on two threads at once, and the game crashed in about
half of the starts, most often when a console command arrived in that second. The bridge skips
the listeners of a state that is still running its `main.lua`, and holds omegga's messages, until
UE4SS's event loop starts (`still_starting` in `main.cpp`). The plugin also waits for the mod
to answer before it sends its own `log LogBRDialogs off` (`#quietDialogs` in `omegga.main.ts`),
so that command arrives after the start.

## Bridge

The mod listens on `\\.\pipe\omegga-ue4ss-<hash>`, where `<hash>` is the first 16 hex digits of
the sha256 of the exact `OMEGGA_UE4SS_SOCKET` value the game gets. omegga expands
`${dataDir}/UE4SS/bridge.sock` as text, so the value keeps its `/`; the plugin expands
`doc.json` the same way (`launchEnv`, `bridgeEndpoint`) to name the same pipe. The line protocol
is the same as on Linux ([interop.md](interop.md#transport)).
