// The Luau the bridge runs in each world's Luau state: it defines the global
// UE4SS table, which calls the natives UE4SS Lua mods expose with
// BR.luau.native. Arguments and results cross as JSON (an object keyed by
// position, so nils keep their place):
//
//   request  {"1": arg1, "3": arg3}                      (n is implied by the call)
//   reply    {"ok": true, "n": 2, "values": {"1": v1, "2": v2}}
//            {"ok": false, "error": "message"}
//
// The name "" lists the natives: {"ok": true, "n": 1, "values": {"1": [names]}}.
// A native a plugin's mod exposes is named "<plugin>:<name>".
#pragma once

namespace omegga_luau
{
    // MSVC caps one string literal at 16 KB; adjacent literals join past that
    inline constexpr const char RUNTIME[] = R"luau(--!nocheck
local native = ...

local json = {}
do
	local escapes = { ['"'] = '\\"', ["\\"] = "\\\\", ["\b"] = "\\b", ["\f"] = "\\f", ["\n"] = "\\n", ["\r"] = "\\r", ["\t"] = "\\t" }
	local function escapeChar(c)
		return escapes[c] or string.format("\\u%04x", string.byte(c))
	end
	local encode
	function encode(v, depth)
		depth = depth or 0
		if depth > 32 then
			error("UE4SS: a value nests too deeply to send", 0)
		end
		local t = typeof(v)
		if v == nil then
			return "null"
		elseif t == "boolean" then
			return tostring(v)
		elseif t == "number" then
			if v ~= v or v == math.huge or v == -math.huge then
				return "null"
			end
			if v % 1 == 0 and math.abs(v) < 2 ^ 53 then
				return string.format("%d", v)
			end
			return string.format("%.17g", v)
		elseif t == "integer" then
			return tostring(v)
		elseif t == "string" then
			return '"' .. (string.gsub(v, '[%c"\\]', escapeChar)) .. '"'
		elseif t == "table" then
			local n, array = 0, true
			for k in v do
				n += 1
				if type(k) ~= "number" or k < 1 or k % 1 ~= 0 then
					array = false
				end
			end
			if n == 0 then
				return "{}"
			end
			local parts = table.create(n)
			if array and #v == n then
				for i = 1, n do
					parts[i] = encode(v[i], depth + 1)
				end
				return "[" .. table.concat(parts, ",") .. "]"
			end
			for k, x in v do
				table.insert(parts, encode(tostring(k)) .. ":" .. encode(x, depth + 1))
			end
			return "{" .. table.concat(parts, ",") .. "}"
		end
		-- game objects travel as their name
		return encode(tostring(v))
	end
	json.encode = encode

	local decodeValue
	local function skip(s, i)
		return string.find(s, "[^ \t\r\n]", i) or #s + 1
	end
	local unescapes = { b = "\b", f = "\f", n = "\n", r = "\r", t = "\t" }
	local function decodeString(s, i)
		local out = {}
		i += 1
		while true do
			local c = string.sub(s, i, i)
			if c == "" then
				error("UE4SS: unterminated string in a reply", 0)
			elseif c == '"' then
				return table.concat(out), i + 1
			elseif c == "\\" then
				local e = string.sub(s, i + 1, i + 1)
				if e == "u" then
					local code = tonumber(string.sub(s, i + 2, i + 5), 16) or 63
					i += 6
					if code >= 0xD800 and code < 0xDC00 and string.sub(s, i, i + 1) == "\\u" then
						local low = tonumber(string.sub(s, i + 2, i + 5), 16) or 0xDC00
						code = 0x10000 + (code - 0xD800) * 0x400 + (low - 0xDC00)
						i += 6
					end
					table.insert(out, utf8.char(code))
				else
					table.insert(out, unescapes[e] or e)
					i += 2
				end
			else
				local j = string.find(s, '["\\]', i) or #s + 1
				table.insert(out, string.sub(s, i, j - 1))
				i = j
			end
		end
	end
	function decodeValue(s, i)
		i = skip(s, i)
		local c = string.sub(s, i, i)
		if c == "{" then
			local t = {}
			i = skip(s, i + 1)
			if string.sub(s, i, i) == "}" then
				return t, i + 1
			end
			while true do
				local k
				k, i = decodeString(s, skip(s, i))
				i = skip(s, i) + 1
				t[k], i = decodeValue(s, i)
				i = skip(s, i)
				local d = string.sub(s, i, i)
				i += 1
				if d == "}" then
					return t, i
				elseif d ~= "," then
					error("UE4SS: malformed reply", 0)
				end
			end
		elseif c == "[" then
			local t, n = {}, 0
			i = skip(s, i + 1)
			if string.sub(s, i, i) == "]" then
				return t, i + 1
			end
			while true do
				n += 1
				t[n], i = decodeValue(s, i)
				i = skip(s, i)
				local d = string.sub(s, i, i)
				i += 1
				if d == "]" then
					return t, i
				elseif d ~= "," then
					error("UE4SS: malformed reply", 0)
				end
			end
		elseif c == '"' then
			return decodeString(s, i)
		elseif string.sub(s, i, i + 3) == "true" then
			return true, i + 4
		elseif string.sub(s, i, i + 4) == "false" then
			return false, i + 5
		elseif string.sub(s, i, i + 3) == "null" then
			return nil, i + 4
		end
		local num = string.match(s, "^-?[%d.eE+-]+", i)
		if not num then
			error("UE4SS: unexpected " .. c .. " in a reply", 0)
		end
		return tonumber(num), i + #num
	end
	json.decode = function(s)
		return (decodeValue(s, 1))
	end
end

local function request(name, n, ...)
	local args = { ... }
	local parts = {}
	for i = 1, n do
		if args[i] ~= nil then
			table.insert(parts, '"' .. i .. '":' .. json.encode(args[i]))
		end
	end
	local ok, reply = pcall(json.decode, native(name, "{" .. table.concat(parts, ",") .. "}"))
	if not ok or type(reply) ~= "table" then
		error("UE4SS." .. name .. ": bad reply", 3)
	end
	if not reply.ok then
		error(tostring(reply.error or ("UE4SS." .. name .. " failed")), 3)
	end
	local values = reply.values or {}
	local out = table.create(reply.n or 0)
	for i = 1, reply.n or 0 do
		out[i] = values[tostring(i)]
	end
	return table.unpack(out, 1, reply.n or 0)
end

local UE4SS = {}
function UE4SS.call(name, ...)
	if type(name) ~= "string" or name == "" then
		error("UE4SS.call: expected the name of a native", 2)
	end
	return request(name, select("#", ...), ...)
end
function UE4SS.list()
	return request("", 0)
end
function UE4SS.has(name)
	for _, have in UE4SS.list() do
		if have == name then
			return true
		end
	end
	return false
end
local function caller(prefix)
	return table.freeze(setmetatable({}, {
		__index = function(_, name)
			if type(name) ~= "string" then
				error("UE4SS: expected the name of a native", 2)
			end
			local full = prefix .. name
			return function(...)
				return request(full, select("#", ...), ...)
			end
		end,
	}))
end
UE4SS.natives = caller("")
function UE4SS.plugin(plugin)
	if type(plugin) ~= "string" or plugin == "" or string.find(plugin, ":", 1, true) then
		error("UE4SS.plugin: expected the name of an omegga plugin", 2)
	end
	return caller(plugin .. ":")
end
-- mods share the world's state, so none may swap a function out under another
_G.UE4SS = table.freeze(UE4SS)
return "installed"
)luau";
} // namespace omegga_luau
