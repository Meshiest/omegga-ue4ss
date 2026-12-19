function Register()
    return "41 57 41 56 41 55 41 54 56 57 55 53 48 81 EC 38 04 00 00 48 89 CE 48 8B 05 ?? ?? ?? ?? 48 31 E0 48 89 84 24 30 04 00 00 45 31 C9 48 85 D2"

    --5.8 LLVM <= 22
    -- return "41 57 41 56 41 55 41 54 56 57 53 48 81 EC 40 04 00 00 48 89 CE 48 8B 05 ?? ?? ?? ?? 48 31 E0 48 89 84 24 38 04 00 00 45 31 C9 48 85 D2"

    -- 5.7
    -- return "56 48 83 EC 40 48 89 CE 48 8B 05 ?? ?? ?? ?? 48 31 E0 48 89 44 24 38 48 89 54 24 20 48 85 D2 74 2D 44 0F B7 0A 31 C0 48 89"
end

function OnMatchFound(MatchAddress)
    return MatchAddress
end
