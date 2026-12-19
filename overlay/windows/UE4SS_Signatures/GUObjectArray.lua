function Register()
    return "48 8D 0D ?? ?? ?? ?? 48 89 F2 E8 ?? ?? ?? ?? 31 C0 88 46 ?? 48 89 F9"
end

function OnMatchFound(MatchAddress)
    local Lea = MatchAddress
    local Offset = DerefToInt32(Lea + 3)
    local Next = Lea + 7
    return Next + Offset
end
