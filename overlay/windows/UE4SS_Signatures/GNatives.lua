-- GNatives, the opcode table ProcessLocalScriptFunction's loop calls through:
-- `lea r15,[rip+GNatives]` right after the EX_Return test on Stack.Code.
function Register()
    return "48 8B 42 20 80 38 04 74 ?? 4C 8D ?? ?? ?? ?? ??"
end

function OnMatchFound(MatchAddress)
    -- RIP-relative operand of the instruction at +9
    local Insn = MatchAddress + 9
    return Insn + 7 + DerefToInt32(Insn + 3)
end
