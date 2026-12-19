-- Example UE4SS mod that exposes natives to the game's own Luau with
-- BR.luau.native. This mod ships with the omegga plugin ue4ss-luau-natives, so
-- each native is named ue4ss-luau-natives:<name>, and the game's Luau can call
-- it as soon as the plugin is installed. The Brickadia mod in
-- ../../game/ue4ss_natives_demo calls them as
-- UE4SS.plugin("ue4ss-luau-natives").<name>(...). Each native runs here, in
-- UE4SS Lua, so it can use UE4SS's API (FindAllOf, StaticFindObject) and BR,
-- which reach things the game's Luau API doesn't offer.
--
-- Any world's mods can call these, with any arguments, so each one checks what
-- it gets and only reads.
local BR = require("omegga.brickadia")

-- the simplest round trip: numbers in, a number out
BR.luau.native("add", function(a, b)
    if type(a) ~= "number" or type(b) ~= "number" then error("add: expected two numbers", 0) end
    return a + b
end)

-- every argument back as it arrived, to check what survives the trip
BR.luau.native("echo", function(...)
    return ...
end)

-- a player's ping, which the game's Luau API doesn't have; by user name or
-- display name
BR.luau.native("ping", function(name)
    local ps = BR.player.find(tostring(name))
    if not ps then error("no player " .. tostring(name), 0) end
    return BR.player.ping(ps)
end)

-- how many live players there are, through UE4SS's FindAllOf. Any world could
-- call this, so it counts one fixed class rather than one the caller names
BR.luau.native("count", function()
    local found = FindAllOf("BRPlayerState")
    return found and #found or 0
end)

-- a few numbers about the server
BR.luau.native("stats", function()
    return {
        players = #BR.player.list(),
        game_seconds = BR.timer.now(),
        ue4ss_lua_kb = math.floor(collectgarbage("count")),
    }
end)

print("[LuauNatives] exposed: " .. table.concat(BR.luau.natives(), ", ") .. "\n")
