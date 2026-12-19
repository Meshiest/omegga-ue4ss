-- BR.luau: the game's own Luau, the language Brickadia mods and the REPL run.
-- A UE4SS Lua mod exposes natives that game mods call as UE4SS.call(name, ...),
-- and can run code in the world's Luau. The bridge installs the UE4SS table into
-- each world's Luau state (the first one after a mod uses BR.luau, and again
-- after every world load), so game code reaches the natives only while the
-- server runs omegga-ue4ss. See docs/luau.md.
--
-- A mod an omegga plugin ships exposes its natives as "<plugin>:<name>", callable
-- as soon as the plugin is installed; the server owner's own mods expose bare
-- names, callable once the luau-natives setting lists them.
--
-- Values cross as JSON: nil, booleans, numbers, strings and tables of those.
-- Anything else (a game object, a function) arrives as its tostring.
local json = require("omegga.json")
local luau = {}

local unpack = table.unpack

-- {"1": a, "3": c} -> a, nil, c
local function from_positions(t, n)
    local out = {}
    for i = 1, n do out[i] = t[tostring(i)] end
    return out
end

local function to_positions(values, n)
    local parts = {}
    for i = 1, n do
        if values[i] ~= nil then parts[#parts + 1] = '"' .. i .. '":' .. json.encode(values[i]) end
    end
    return "{" .. table.concat(parts, ",") .. "}"
end

local function highest_position(t)
    local n = 0
    for k in pairs(t) do
        local i = tonumber(k)
        if i and i > n then n = i end
    end
    return n
end

local natives = {}

--- Lets the game's Luau call `fn`. In a mod an omegga plugin ships, the native is
--- `<plugin>:<name>`, called as `UE4SS.call("<plugin>:<name>", ...)` or
--- `UE4SS.plugin("<plugin>").<name>(...)`, and any world's mods can call it as
--- soon as the plugin is installed, so it must be safe for any caller with any
--- arguments. In the server owner's own mods it is `name`, called as
--- `UE4SS.call(name, ...)`, once the luau-natives setting lists it.
---
--- `fn` runs on the game thread, inside the game code that called it, and gets
--- the arguments as Lua values; what it returns comes back as the call's
--- results, and an error it raises is raised in the caller. Exposing a name
--- again replaces it; `fn = nil` takes it away. `name` can't hold `:`.
--- Returns the full name.
---@param name string
---@param fn? fun(...): ...
---@return string
function luau.native(name, fn)
    assert(type(name) == "string" and name ~= "", "BR.luau.native: name must be a non-empty string")
    assert(not name:find(":", 1, true), "BR.luau.native: name can't hold ':' (a plugin's natives get the plugin's name in front)")
    if fn == nil then
        -- an older bridge DLL returns nothing
        local full = __luau_native(name, nil) or name
        natives[full] = nil
        return full
    end
    assert(type(fn) == "function", "BR.luau.native: fn must be a function")
    local full = __luau_native(name, function(payload)
        local ok, args = pcall(json.decode, payload)
        if not ok or type(args) ~= "table" then
            return json.encode({ ok = false, error = name .. ": bad arguments" })
        end
        -- with the count: # of a table with a hole may stop at the hole
        local n_args = highest_position(args)
        local results = table.pack(pcall(fn, unpack(from_positions(args, n_args), 1, n_args)))
        if not results[1] then
            return json.encode({ ok = false, error = tostring(results[2]) })
        end
        local n = results.n - 1
        local values = {}
        for i = 1, n do values[i] = results[i + 1] end
        local encoded, reply = pcall(to_positions, values, n)
        if not encoded then
            return json.encode({ ok = false, error = name .. ": its results can't be sent: " .. tostring(reply) })
        end
        return '{"ok":true,"n":' .. n .. ',"values":' .. reply .. "}"
    end) or name
    natives[full] = fn
    return full
end

--- The full names this mod exposed (`<plugin>:<name>` in a plugin's mod; other
--- mods' natives aren't listed).
---@return string[]
function luau.natives()
    local out = {}
    for name in pairs(natives) do out[#out + 1] = name end
    table.sort(out)
    return out
end

--- Runs `code` as a function body in the world's Luau, with the game's globals.
--- Returns true and its results joined by tabs, or false and the error. Code here
--- runs with the server's full rights; never pass it text a player typed.
---@param code string
---@return boolean ok
---@return string text
function luau.eval(code)
    assert(type(code) == "string", "BR.luau.eval: code must be a string")
    return __luau_eval(code)
end

--- Whether the UE4SS table is installed in the current world's Luau.
---@return boolean
function luau.ready()
    return __luau_status().installed
end

--- { attached, installed, installs, error?, allowed = { name, ... }, callable = { name, ... },
--- functions = { luau_compile = offset, ... } }: what the bridge found in the game, the
--- natives the ue4ss plugin's luau-natives setting lists, and the full names of every
--- native the game's Luau can call, for diagnosing a server where game Luau can't
--- reach a native.
function luau.status()
    return __luau_status()
end

return luau
