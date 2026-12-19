// The game's own Luau VM, reached from C++: the Luau functions are found in the
// game's code when first needed (from strings and Luau's library tables, nothing
// hardcoded), the world's lua_State through its script subsystem, and a self-test
// runs on the live state before anything else does.
//
// Game thread only.
#pragma once

#include <cstdint>
#include <map>
#include <string>
#include <string_view>

namespace omegga_luau
{
    // Answers the game's Luau calling the C function installed with `attach`:
    // name and payload are its two string arguments, the result is what it returns.
    using NativeHandler = std::string (*)(std::string_view name, std::string_view payload);

    // Finds the state behind the world's script subsystem at `subsystem`. When it is a state the
    // runtime is not installed in yet (the first world, or a new one after a world
    // load), runs `runtime` there as a chunk whose one argument is the C function
    // that calls `handler`. `installed` is set when that happened on this call.
    // With an empty `runtime` it attaches without changing the state (eval only).
    auto attach(uintptr_t subsystem, std::string_view runtime, NativeHandler handler, bool& installed, std::string& why) -> bool;

    // Whether the attached state is still the live one behind the subsystem. A new
    // state at the old one's address passes; runtime_present tells them apart.
    auto still_attached(uintptr_t subsystem) -> bool;

    // Whether the attached state still has the UE4SS global the runtime adds.
    auto runtime_present() -> bool;

    // Forgets the attached state (the world it belonged to is gone).
    auto detach() -> void;

    // Runs `code` as a function body in the attached state; out is its results
    // joined by tabs (tostring each), or the error message.
    auto eval(std::string_view code, std::string& out) -> bool;

    // The attached lua_State, or 0.
    auto state() -> uintptr_t;

    // How many times the runtime was installed.
    auto installs() -> int;

    // The Luau functions found, by name, as offsets from the game image's base;
    // empty until the first attach. The reason the search failed, if it did.
    auto found() -> const std::map<std::string, uintptr_t>&;
    auto resolve_error() -> const std::string&;

    // Whether the functions were not found, or failed the self-test: nothing here
    // works for the rest of the process.
    auto gave_up() -> bool;
} // namespace omegga_luau
