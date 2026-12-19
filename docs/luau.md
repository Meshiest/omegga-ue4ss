# Natives for the game's own Luau

Brickadia mods run in the game's own Luau VM, separate from UE4SS's Lua 5.4. The bridge
connects the two: a UE4SS Lua mod exposes functions with `BR.luau.native`, and game code (a
mod's `server/server.luau`, or the REPL) calls them through the global `UE4SS` table. A native
can use everything UE4SS Lua can (`FindAllOf`, `StaticFindObject`, hooks, `BR`), so a game mod
gets what the game's Luau API doesn't offer, such as a player's ping.

[examples/luau-natives](../examples/luau-natives) is a working plugin with both halves: a UE4SS
mod that exposes five natives and a Brickadia mod with a `/ue4ss` chat command that calls them.

## Turning it on

A world can require mods from anyone, and every mod in a loaded world can call `UE4SS.call`, so
a native runs with UE4SS's rights on behalf of whoever made the world. What makes a native
callable is the server owner's say, which comes in one of two ways.

**A plugin's natives are on as soon as the plugin is installed.** A UE4SS mod that an omegga
plugin ships in its `mods/` folder exposes `BR.luau.native("ping", fn)` as
`<plugin>:ping`, where `<plugin>` is the plugin's omegga name (its `doc.json` `name`). Any
world's mods can call it, with no setting, as `UE4SS.call("my-plugin:ping", ...)` or
`UE4SS.plugin("my-plugin").ping(...)`. Installing the plugin is the owner's say. So a plugin
author must make every native safe for any caller and any arguments: check each argument's type,
don't let the caller pick what to read or change (a class name, an object path, a file), and
don't return what a world's mods shouldn't learn.

The namespace is given, never chosen: a name passed to `BR.luau.native` can't hold `:`, and the
prefix comes from the plugin that ships the mod, so one plugin can't take another's names. The
ue4ss plugin writes which plugin ships each mod to `data/UE4SS/luau-plugin-mods.txt` when it
starts (one `<ModName>` tab `<plugin>` a line). When two plugins ship a mod of the same name,
neither gets the namespace, and the log says so; that mod's natives are then bare names, like
the owner's own.

**The owner's own natives need listing.** A UE4SS mod no plugin ships, such as one in
`data/Mods`, exposes bare names, which
are refused until the server owner lists them in the ue4ss plugin's `luau-natives` setting
(omegga's web UI, plugin settings), one native name per entry; it is empty by default. List a
native only when it is safe for anyone to call with any arguments. A mod that exposes a native
that isn't listed gets a warning in the log naming the setting, and the name is refused exactly
like one nobody exposed (`no UE4SS native <name>`). The plugin writes the list to
`data/UE4SS/luau-natives.txt` when it starts, and the bridge reads it again when it changes, so
a name taken off the list stops working without a game restart.

With no native callable, neither a plugin's nor a listed one, the bridge doesn't add the
`UE4SS` table to the game's Luau at all. Once added, it stays until the next world load, empty
if every native has gone.

`BR.luau.eval` (UE4SS Lua running code in the game's Luau) needs no setting: it only goes the
other way, from the server's own mods into the game.

## UE4SS Lua side

| | |
|--|--|
| `BR.luau.native(name, fn)` | the game's Luau can call `fn`: as `UE4SS.call("<plugin>:<name>", ...)` from a mod a plugin ships, at once; as `UE4SS.call(name, ...)` from the owner's own mods, once `luau-natives` lists `name`. Exposing a name again replaces it, `fn = nil` takes it away, and `name` can't hold `:`. Returns the full name |
| `BR.luau.natives()` | the full names this mod exposed |
| `BR.luau.eval(code)` | run `code` as a function body in the world's Luau: `true` and its results joined by tabs, or `false` and the error |
| `BR.luau.ready()` | whether the `UE4SS` table is in the current world's Luau |
| `BR.luau.status()` | `{ attached, installed, installs, error?, allowed, callable, functions }`: `allowed` is the `luau-natives` list, `callable` the full name of every native the game's Luau can call, the rest is for a build where it doesn't attach |

```lua
local BR = require("omegga.brickadia")

-- in a mod the plugin my-plugin ships: the game calls it as my-plugin:ping
BR.luau.native("ping", function(name)
    if type(name) ~= "string" then error("ping: expected a player name", 0) end
    local ps = BR.player.find(name)
    if not ps then error("no player " .. name, 0) end
    return BR.player.ping(ps)
end)
```

`fn` runs on the game thread, inside the game code that called it, under the bridge's
[watchdog](lua-api.md#the-watchdog): a native that runs past its budget is stopped and the
caller gets the error. Natives are dropped when the mod that exposed them stops. `eval` runs
with the server's full rights, so never pass it text a player typed.

## Game Luau side

| | |
|--|--|
| `UE4SS.call(name, ...)` | call a native by its full name (`"my-plugin:ping"`, or a listed bare name); its results come back as the call's results, and its error is raised in the caller |
| `UE4SS.plugin(plugin).<name>(...)` | call the plugin's native `<plugin>:<name>` |
| `UE4SS.natives.<name>(...)` | the same as `UE4SS.call(name, ...)`, as a function |
| `UE4SS.list()` | the full name of every native the game's Luau can call: every plugin's, and the owner's that `luau-natives` lists |
| `UE4SS.has(name)` | whether `name` is in `UE4SS.list()` |

```lua
--!nocheck
Player.Command:Observe(function(ev)
	if ev.command ~= "ping" then return end
	local bridge = rawget(_G, "UE4SS")
	if not bridge or not bridge.has("my-plugin:ping") then return ev.player:Message("this server has no my-plugin") end
	ev.player:Message(ev.player.userName .. ": " .. bridge.plugin("my-plugin").ping(ev.player.userName) .. " ms")
end)
```

`UE4SS` exists only on servers that run omegga-ue4ss with at least one callable native, and
only from shortly after each world loads: the bridge looks for the world's Luau state every 30
ticks, so a script reads it when it needs it (`rawget(_G, "UE4SS")`), not once at load. The game
freezes the globals of each world's state; the bridge adds `UE4SS` to them and freezes them
again, so mods still can't change them, and `UE4SS` itself is frozen too, so no mod can swap
out a function another mod calls.

Arguments and results cross as JSON: `nil`, booleans, numbers, strings and tables of those.
`nil`s keep their place (`UE4SS.call("f", 1, nil, 3)` arrives as `1, nil, 3`). Anything else, a
game object or a function, arrives as its `tostring`. Calls are synchronous and can't wait: a
native that needs omegga or another tick answers later through a game event, not a reply.

## Reloads

| | `UE4SS.call` and `BR.luau.eval` |
| --- | --- |
| a world load (`br.World.Load`) | work again within 30 ticks of the new world's state appearing; `eval` attaches on the spot |
| a hot reload of game mods (`br.Content.Reload`) | keep working |
| reloading an omegga plugin, the ue4ss plugin included | keep working: the UE4SS mods and the bridge stay as they are |
| UE4SS's `RestartMod`, or reloading the BrickadiaBridge C++ mod | not supported: the game's Luau keeps functions that point into the old bridge |

Every 30 ticks the bridge checks that the world's state is the one it attached to and that
`UE4SS` is still in it, so a new state that took the old one's address gets the table again.
A plugin's mods are named from `luau-plugin-mods.txt` when they expose a native; a plugin
installed while the game runs gets its mods loaded, and its natives, at the next game start.

## How the bridge reaches the game's VM

`native/BrickadiaBridge/src/luau.cpp`. Nothing is hardcoded. The bridge does nothing until a
Lua mod uses `BR.luau` (`eval` or `status`, or `native` with a callable name); the first time,
it finds the Luau functions in the game's code:

| Function | How it is found |
| --- | --- |
| `luau_compile`, `luau_load` | the code referencing `"=repl"`: the call before it and the call after it (every such site must agree) |
| `lua_pushcclosurek` | the first call after the code referencing `"announce"` (the game registering that global) |
| `lua_tolstring` | the first call in the string library's `len` (its `luaL_Reg` table is found through the `"gsub"` entry) |
| `lua_pushlstring` | the one call that string `sub` makes once and `len` doesn't make |
| `lua_error` | the last call in the base library's `error` (table found through `"gcinfo"`) |
| `lua_pcall` | the first function within 16 KB of `lua_pushcclosurek` that calls a function referencing `"error in error handling"` |
| `free` | Windows: the import the REPL calls right after `luau_load`; Linux: the C library's |

Function bounds come from `.pdata` on Windows and from `.eh_frame_hdr` on Linux. The world's
`lua_State` is found from its `BRScriptSubsystem` (`BRLuauReplSubsystem` in older builds) by
scanning pointer chains of up to three steps; a candidate counts only if its type tag is a
thread's, its stack is sane and its global state's main thread points back at it. The chain found
is kept for the rest of the process. All of these reads are checked (`VirtualQuery` on Windows,
`process_vm_readv` on Linux), so a wrong guess is refused instead of faulting.

Before anything else runs, a self-test checks every function on the live state: a chunk that
returns `'ok' .. (1 + 1)`, one that raises an error, a C function round trip with quotes and
spaces, and `lua_error` from C. If the functions aren't found or the test fails, the bridge logs
why (`BR.luau.status().error`) and leaves the game's VM alone for the rest of the process.

Installing the `UE4SS` table needs the frozen globals unfrozen for a moment. Luau keeps a
table's readonly flag in its header (`Table` + 4); the bridge clears it, checks with
`table.isfrozen(_G)` that this unfroze the table, runs the runtime
(`native/BrickadiaBridge/src/luau_runtime.hpp`), sets the flag again and checks once more. A
layout that doesn't match stops at the first check.

The bridge's C function is the one thing the game's Luau holds: `UE4SS.call` sends the name and a
JSON payload, the bridge finds the native's Lua thread, runs it and returns the JSON reply. A
native that runs game Luau that calls a native again works (the thread's stack is kept), up to
eight levels deep.

## Checked on

| | Windows | Linux |
| --- | --- | --- |
| nothing in the game's Luau while no native is callable; eval still works | yes | yes |
| a listed native callable, an unlisted one refused; list changes apply without a restart | yes | yes |
| functions found and self-test | yes | yes |
| state found through `BRScriptSubsystem` | yes | yes |
| a mod's `server.luau` sees `UE4SS` | yes | yes |
| values both ways, `nil` holes, errors, unknown names | yes | yes |
| reinstalled after a world load | yes | yes |
| a runaway native stopped by the watchdog (5 s), the caller gets the error | yes | yes |
| globals frozen again afterwards | yes | yes |

The `/ue4ss` command in the example needs a player in the game; it hasn't been run from a client.
