function Register()
    -- StaticConstructObject_Internal(const FStaticConstructObjectParameters&), from the function
    -- entry; one match in the server exe and in the client. Frame sizes, the stack cookie's RIP
    -- displacement and branch and call offsets are wildcarded. The tail is the
    -- ClassFlags & (CLASS_Native | CLASS_Intrinsic) = 0x10000080 test that patternsleuth keys on.
    -- An older pattern (... 48 81 EC 98 02 00 00 48 89 CE ...) matched a DXGI adapter picker
    -- (CreateDXGIFactory / EnumAdapters / GetDesc), not this function.
    return "41 57 41 56 56 57 55 53 48 81 EC ?? ?? 00 00 C5 F8 29 B4 24 ?? ?? 00 00 48 89 CE 48 8B 05 ?? ?? ?? ?? 48 31 E0 48 89 84 24 ?? ?? 00 00 48 8B 19 48 8B 51 08 44 8B 49 18 4C 8B 79 28 44 8B 71 70 4D 85 FF 74 ?? 49 8B 4F 10 48 63 43 38 3B 41 38 7E ?? 41 F6 C1 10 75 ?? E8 ?? ?? ?? ?? F7 83 ?? ?? 00 00 80 00 00 10"
end

function OnMatchFound(MatchAddress)
    return MatchAddress
end
