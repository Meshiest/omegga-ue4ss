function Register()
    return "41 89 D0 48 89 CA 48 8B 0D ?? ?? ?? ?? 48 85 C9 74"
end

function OnMatchFound(MatchAddress)
    local Mov = MatchAddress + 6
    local Offset = DerefToInt32(Mov + 3)
    local Next = Mov + 7
    return Next + Offset
end
