--!nocheck
-- Calls natives a UE4SS Lua mod exposed with BR.luau.native (see
-- ../../../mods/LuauNatives). That mod ships with the omegga plugin
-- ue4ss-luau-natives, so its natives are named ue4ss-luau-natives:<name>.
-- UE4SS is a global the omegga-ue4ss bridge puts in the world's Luau; on a
-- server without the bridge it is nil, so look it up when it's needed, not
-- when the script loads.
--
--   /ue4ss                  list the natives
--   /ue4ss ping [name]      a player's ping (yours by default)
--   /ue4ss count            live players, counted in UE4SS Lua
--   /ue4ss stats            numbers about the server
--   /ue4ss add <a> <b>      a + b, computed in UE4SS Lua

local PLUGIN = "ue4ss-luau-natives"

local function bridge()
	local ue4ss = rawget(_G, "UE4SS")
	if not ue4ss then
		error("this server isn't running the omegga-ue4ss bridge", 0)
	end
	return ue4ss
end

-- the plugin's natives: natives().ping(name) calls ue4ss-luau-natives:ping
local function natives()
	return bridge().plugin(PLUGIN)
end

local function show(v)
	if type(v) ~= "table" then
		return tostring(v)
	end
	local parts = {}
	for k, x in v do
		table.insert(parts, tostring(k) .. "=" .. show(x))
	end
	table.sort(parts)
	return "{" .. table.concat(parts, ", ") .. "}"
end

local commands = {}

function commands.list(player)
	return "natives: " .. table.concat(bridge().list(), ", ")
end

function commands.ping(player, name)
	name = name or player.userName
	return name .. ": " .. natives().ping(name) .. " ms"
end

function commands.count(player)
	return "players: " .. natives().count()
end

function commands.stats(player)
	-- the same call by its full name
	return show(bridge().call(PLUGIN .. ":stats"))
end

function commands.add(player, a, b)
	return tostring(natives().add(tonumber(a) or 0, tonumber(b) or 0))
end

Player.Command:Observe(function(ev)
	if ev.command ~= "ue4ss" then
		return
	end
	local words = string.split(ev.args, " ")
	local sub = table.remove(words, 1)
	if sub == nil or sub == "" then
		sub = "list"
	end
	local fn = commands[sub]
	local ok, reply = pcall(function()
		if not fn then
			error("unknown subcommand " .. sub, 0)
		end
		return fn(ev.player, table.unpack(words))
	end)
	ev.player:Message((ok and "" or "error: ") .. tostring(reply))
	print("[ue4ss_natives_demo] " .. ev.player.userName .. " /ue4ss " .. ev.args .. " -> " .. tostring(reply))
end)

-- the bridge installs UE4SS a moment after the world loads
task.spawn(function()
	for _ = 1, 30 do
		if rawget(_G, "UE4SS") then
			print("[ue4ss_natives_demo] UE4SS natives: " .. table.concat(UE4SS.list(), ", "))
			return
		end
		task.wait(1)
	end
	print("[ue4ss_natives_demo] no UE4SS bridge on this server")
end)
