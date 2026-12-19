function Register()
    return "4C 8D 7E ?? 44 39 46 ?? C7 46 ?? 00 00 00 00 7D 1F 4C 89 7C 24 28 C7 44 24 20 00 00 00 00 B9 02 00 00"
    --return "4C 8D 7E ?? 4C 8D 66 ?? 44 39 46 ?? 7D 76 C7 46 ?? 00 00 00 00 4C 89 7C 24 28 C7 44 24 20 00 00 00 00"

    --5.8 LLVM <= 22
    -- return "41 57 41 56 41 55 41 54 56 57 55 53 48 81 EC 68 08 00 00 C5 F9 7F BC 24 50 08 00 00 C5 F9 7F B4 24 40 08 00 00"
    -- 5.7
    -- return "41 57 41 56 41 54 56 57 55 53 48 81 EC 60 08 00 00 C5 F9 7F BC 24 50 08 00 00 C5 F9 7F B4 24 40 08 00 00"
end

function OnMatchFound(MatchAddress)
    -- crawl backward until we hit the start of the function
    while true do
      local int = DerefToInt32(MatchAddress)
      if int == -858993460 then -- CC CC CC CC
        return MatchAddress + 4
      else
        MatchAddress = MatchAddress - 1
      end
    end

    -- 5.8 LLVM <= 22 & prior
    return MatchAddress
end
