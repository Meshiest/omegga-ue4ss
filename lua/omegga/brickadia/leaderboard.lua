-- BR.leaderboard: Leaderboard values on players and teams.
local I = require("omegga.brickadia.internal")
local BR = I.BR
local cdo, valid, wirestring = I.cdo, I.valid, I.wirestring
local leaderboard = {}

-- Leaderboard values are Int64s by name, on a PlayerState or a team. EA4 keys
-- them by WireString, which UE4SS can't marshal (calling the PlayerState's own
-- Get/SetLeaderboardValue from Lua crashes the server), so they go through the
-- player library's raw calls.

local team_class
local function owner(target)
    valid(target, "the leaderboard's player or team")
    team_class = team_class or StaticFindObject(I.SCRIPT .. "BRGameModeTeam")
    return (team_class and team_class:IsValid() and target:IsA(team_class)) and "Team" or "Player"
end

local function call(fn, target, args)
    args.Self = BR.raw.ptr(target)
    return BR.raw.call(cdo("BRLuauPlayerLibrary"), "BRLuauPlayerLibrary", fn, args)
end

local function int64(v) return string.pack("<i8", math.tointeger(v) or math.floor(v)) end

function leaderboard.get(target, name)
    local kind = owner(target)
    return (string.unpack("<i8", call("Get" .. kind .. "LeaderboardValue", target, { Key = wirestring(name) }).ReturnValue))
end

function leaderboard.set(target, name, value)
    local kind = owner(target)
    call("Set" .. kind .. "LeaderboardValue", target, { Key = wirestring(name), Value = int64(value) })
end

function leaderboard.add(target, name, delta)
    local kind = owner(target)
    call("Add" .. kind .. "LeaderboardValue", target, { Key = wirestring(name), Delta = int64(delta) })
end

return leaderboard
