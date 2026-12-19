function Register()
    -- 5.9 (Clang 23): function entry of UObject::CallFunctionByNameWithArguments, right after
    -- ProcessInternal / ProcessLocalScriptFunction in ScriptCore. The stack size and the xmm6
    -- spill slot are wildcarded so small frame changes don't break it.
    return "55 41 57 41 56 41 55 41 54 56 57 53 48 81 EC ?? ?? 00 00 48 8D AC 24 80 00 00 00 C5 F8 29 75 ?? 4C 89 CB 4D 89 C4 49 89 CF 48 8B 05 ?? ?? ?? ?? 48 31 E8"

    -- 5.8 LLVM <= 22: a piece unique among the two the pattern above hits, then a crawl back
    -- to the entry. On 5.9 that resolves to an unrelated math routine.
    -- return "0F AF ?? 49 C1 ?? 02 4C 89 ?? ?? 48 8D 04 95 00 00 00 00 48 89 45 ?? ?? 0F AF"
end

function OnMatchFound(MatchAddress)
    -- the pattern starts at the function entry
    return MatchAddress
end
