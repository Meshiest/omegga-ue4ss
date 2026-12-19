-- UObject::CallFunctionByNameWithArguments(Cmd, Ar, Executor, bForceCallWithNonExec).
-- SysV args land in rdi/rsi/rdx/rcx/r8; this build parks Executor (rcx) in r13 and
-- bForceCallWithNonExec (r8d) in r12d, spills Ar (rdx) and Cmd (rsi) to the frame, and keeps
-- this (rdi) in rbx. Brickadia Linux dedicated server, verified on EA4. The register
-- assignment and frame slots move between builds, so the frame offsets are wildcards.
function Register()
    return "55 48 89 E5 41 57 41 56 41 55 41 54 53 48 81 EC ?? ?? 00 00 45 89 C4 49 89 CD 48 89 95 ?? ?? FF FF 48 89 FB 48 89 B5 ?? ?? FF FF"
end

function OnMatchFound(MatchAddress)
    return MatchAddress
end
