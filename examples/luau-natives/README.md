# UE4SS Lua natives from a Brickadia mod

An omegga plugin with two mods:

- `mods/LuauNatives`, a UE4SS Lua mod, exposes five natives with `BR.luau.native`: `add`,
  `echo`, `ping` (a player's ping, which the game's Luau API doesn't have), `count` (live
  players, through UE4SS's `FindAllOf`) and `stats`. The mod ships with this plugin, whose
  omegga name is `ue4ss-luau-natives`, so the natives are `ue4ss-luau-natives:add` and so on.
- `game/ue4ss_natives_demo`, a Brickadia mod, calls them from its server script through the
  `UE4SS` table the bridge installs in the game's Luau, as
  `UE4SS.plugin("ue4ss-luau-natives").ping(name)`.

How it works is in [docs/luau.md](../../docs/luau.md).

## Try it

1. Copy this folder into the server's `plugins/` next to `ue4ss`, and restart the server; the
   ue4ss plugin loads its `mods/LuauNatives` with the others. No setting is needed: a plugin's
   natives are callable as soon as the plugin is installed.
2. Copy `game/ue4ss_natives_demo` into the server's `data/Saved/Mods/`, and load a world that
   requires the mod.
3. In chat:

   | | |
   |--|--|
   | `/ue4ss` | the natives the game may call |
   | `/ue4ss ping` | your ping; `/ue4ss ping <name>` someone else's |
   | `/ue4ss count` | live players, counted in UE4SS Lua |
   | `/ue4ss stats` | players, game seconds, UE4SS Lua memory |
   | `/ue4ss add 2 3` | `5`, added in UE4SS Lua |

Any world's mods can call these natives, with any arguments, so each one checks its arguments
and only reads; none lets the caller choose what to look up. A native of your own plugin needs
the same care.

Once a world with the mod has loaded, the server log shows
`[ue4ss_natives_demo] UE4SS natives: ue4ss-luau-natives:add, ue4ss-luau-natives:count, ...`.
On a server without omegga-ue4ss it shows `no UE4SS bridge on this server`, and the commands
answer with an error.

From the server's Luau REPL (the remote console's `eval`) the same calls work directly:

```lua
return UE4SS.call("ue4ss-luau-natives:add", 2, 3), UE4SS.plugin("ue4ss-luau-natives").count()
```
