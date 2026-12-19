-- The Windows build, through the UE4SS tree's xmake project: native/build.ps1 copies
-- this directory to cppmods/BrickadiaBridge, which cppmods/xmake.lua includes.
-- UE4SS loads Mods/BrickadiaBridge/dlls/main.dll. (Linux builds with CMakeLists.txt.)
target("BrickadiaBridge")
    add_rules("ue4ss.mod")
    set_basename("main")
    -- allocator.cpp only matters to ELF symbol interposition; a DLL's operator new
    -- is its own CRT's already
    add_files("src/main.cpp", "src/socket.cpp", "src/luau.cpp")
    -- Lua's C API comes from UE4SS.dll, which runs the Lua states this mod is handed;
    -- a static copy of Lua here would be a second runtime working on them
    add_defines("LUA_BUILD_AS_DLL")
    -- the pipe's security descriptor and its name's sha256
    add_syslinks("advapi32", "bcrypt")
