// See luau.hpp. The rules that find each Luau function, and how they were checked
// on Windows and Linux, are in docs/luau.md.
#include "luau.hpp"

#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#else
#include <link.h>
#include <sys/uio.h>
#include <unistd.h>
#endif

#include <algorithm>
#include <cctype>
#include <cstdlib>
#include <cstring>
#include <set>
#include <vector>

namespace omegga_luau
{
    namespace
    {
        struct GL; // a lua_State of the game's Luau
        using gl_CFunction = int (*)(GL*);
        using luau_compile_t = char* (*)(const char*, size_t, void*, size_t*);
        using luau_load_t = int (*)(GL*, const char*, const char*, size_t, int);
        using lua_pcall_t = int (*)(GL*, int, int, int);
        using lua_pushcclosurek_t = void (*)(GL*, gl_CFunction, const char*, int, void*);
        using lua_tolstring_t = const char* (*)(GL*, int, size_t*);
        using lua_pushlstring_t = void (*)(GL*, const char*, size_t);
        using lua_error_t = void (*)(GL*);

        struct
        {
            luau_compile_t compile;
            luau_load_t load;
            lua_pcall_t pcall;
            lua_pushcclosurek_t pushcclosurek;
            lua_tolstring_t tolstring;
            lua_pushlstring_t pushlstring;
            lua_error_t error;
            void (*free)(void*); // the allocator luau_compile's buffer came from
        } G;

        bool g_tried = false;
        bool g_resolved = false;
        std::string g_resolve_error;
        std::map<std::string, uintptr_t> g_found;

#ifdef _WIN32
        auto readable(const void* p, size_t n) -> bool
        {
            MEMORY_BASIC_INFORMATION mbi{};
            if (!VirtualQuery(p, &mbi, sizeof mbi) || mbi.State != MEM_COMMIT) return false;
            if (mbi.Protect & (PAGE_NOACCESS | PAGE_GUARD)) return false;
            auto end = reinterpret_cast<uintptr_t>(mbi.BaseAddress) + mbi.RegionSize;
            return reinterpret_cast<uintptr_t>(p) + n <= end;
        }
        template <class T> auto peek(uintptr_t a, T& out) -> bool
        {
            if (!a || !readable(reinterpret_cast<void*>(a), sizeof(T))) return false;
            std::memcpy(&out, reinterpret_cast<void*>(a), sizeof(T));
            return true;
        }
#else
        // the kernel copies, and reports EFAULT for unmapped memory instead of faulting
        template <class T> auto peek(uintptr_t a, T& out) -> bool
        {
            if (!a) return false;
            iovec local{&out, sizeof(T)}, remote{reinterpret_cast<void*>(a), sizeof(T)};
            return process_vm_readv(getpid(), &local, 1, &remote, 1, 0) == static_cast<ssize_t>(sizeof(T));
        }
#endif

        // ---- the game image: g_text is its code, g_data the other mapped parts ----
        struct Section
        {
            uint8_t* p;
            size_t n;
        };
        uintptr_t g_base;
        Section g_text{};
        std::vector<Section> g_data;

        auto in_text(const uint8_t* p) -> bool
        {
            return p >= g_text.p && p < g_text.p + g_text.n;
        }
        auto in_data(uint64_t v) -> bool
        {
            auto* p = reinterpret_cast<uint8_t*>(v);
            return std::any_of(g_data.begin(), g_data.end(), [p](const Section& s) { return p >= s.p && p < s.p + s.n; });
        }

#ifdef _WIN32
        auto load_image() -> bool
        {
            auto* base = reinterpret_cast<uint8_t*>(GetModuleHandleW(nullptr));
            g_base = reinterpret_cast<uintptr_t>(base);
            auto* dos = reinterpret_cast<IMAGE_DOS_HEADER*>(base);
            auto* nt = reinterpret_cast<IMAGE_NT_HEADERS64*>(base + dos->e_lfanew);
            auto* sec = IMAGE_FIRST_SECTION(nt);
            for (int i = 0; i < nt->FileHeader.NumberOfSections; ++i)
            {
                std::string_view name(reinterpret_cast<char*>(sec[i].Name), strnlen(reinterpret_cast<char*>(sec[i].Name), 8));
                Section s{base + sec[i].VirtualAddress, sec[i].Misc.VirtualSize};
                if (name == ".text") g_text = s;
                else if (name == ".rdata" || name == ".data") g_data.push_back(s);
            }
            return g_text.p && !g_data.empty();
        }

        // the primary RUNTIME_FUNCTION holding `p`, following chained (split) entries
        auto func_range(const uint8_t* p, uint8_t*& begin, uint8_t*& end) -> bool
        {
            DWORD64 image = 0;
            auto* rf = RtlLookupFunctionEntry(reinterpret_cast<DWORD64>(p), &image, nullptr);
            if (!rf) return false;
            for (int guard = 0; guard < 8; ++guard)
            {
                auto* info = reinterpret_cast<uint8_t*>(image + rf->UnwindData);
                if (!(info[0] >> 3 & 0x4)) break; // UNW_FLAG_CHAININFO
                int codes = info[2];
                rf = reinterpret_cast<RUNTIME_FUNCTION*>(info + 4 + ((codes + 1) & ~1) * 2);
            }
            begin = reinterpret_cast<uint8_t*>(image + rf->BeginAddress);
            end = reinterpret_cast<uint8_t*>(image + rf->EndAddress);
            return true;
        }
        auto is_func_start(const uint8_t* p) -> bool
        {
            DWORD64 image = 0;
            auto* rf = RtlLookupFunctionEntry(reinterpret_cast<DWORD64>(p), &image, nullptr);
            return rf && reinterpret_cast<uint8_t*>(image + rf->BeginAddress) == p;
        }
#else
        // Function starts come from .eh_frame_hdr's sorted lookup table (one entry
        // per FDE); a function runs to the next start. The first object
        // dl_iterate_phdr reports is the game.
        uint8_t* g_hdr;
        const int32_t* g_fdes; // pairs: (start, fde), relative to g_hdr
        size_t g_nfdes;

        auto on_phdr(dl_phdr_info* info, size_t, void*) -> int
        {
            g_base = info->dlpi_addr;
            for (int i = 0; i < info->dlpi_phnum; ++i)
            {
                const auto& ph = info->dlpi_phdr[i];
                auto* p = reinterpret_cast<uint8_t*>(info->dlpi_addr + ph.p_vaddr);
                if (ph.p_type == PT_LOAD && (ph.p_flags & PF_X)) g_text = {p, ph.p_memsz};
                else if (ph.p_type == PT_LOAD) g_data.push_back({p, ph.p_memsz});
                else if (ph.p_type == PT_GNU_EH_FRAME) g_hdr = p;
            }
            return 1;
        }
        auto load_image() -> bool
        {
            dl_iterate_phdr(on_phdr, nullptr);
            // version 1, eh_frame_ptr pcrel|sdata4, count udata4, table datarel|sdata4
            if (!g_text.p || g_data.empty() || !g_hdr || g_hdr[0] != 1 || g_hdr[1] != 0x1b || g_hdr[2] != 0x03 || g_hdr[3] != 0x3b) return false;
            uint32_t n;
            std::memcpy(&n, g_hdr + 8, 4);
            g_nfdes = n;
            g_fdes = reinterpret_cast<const int32_t*>(g_hdr + 12);
            return g_nfdes > 0;
        }
        auto fde_start(size_t i) -> uint8_t*
        {
            return g_hdr + g_fdes[2 * i];
        }
        auto func_range(const uint8_t* p, uint8_t*& begin, uint8_t*& end) -> bool
        {
            size_t lo = 0, hi = g_nfdes;
            while (lo < hi)
            {
                size_t mid = (lo + hi) / 2;
                if (fde_start(mid) <= p) lo = mid + 1;
                else hi = mid;
            }
            if (lo == 0) return false;
            begin = fde_start(lo - 1);
            end = lo < g_nfdes ? fde_start(lo) : g_text.p + g_text.n;
            return in_text(begin);
        }
        auto is_func_start(const uint8_t* p) -> bool
        {
            uint8_t *b, *e;
            return func_range(p, b, e) && b == p;
        }
#endif

        struct Call
        {
            uint8_t* site;
            uint8_t* target;
        };
        // direct calls in [begin, end) to function starts, in address order
        auto calls_in(uint8_t* begin, uint8_t* end) -> std::vector<Call>
        {
            std::vector<Call> out;
            for (uint8_t* p = begin; p + 5 <= end; ++p)
            {
                if (*p != 0xE8) continue;
                int32_t rel;
                std::memcpy(&rel, p + 1, 4);
                uint8_t* t = p + 5 + rel;
                if (in_text(t) && is_func_start(t)) out.push_back({p, t});
            }
            return out;
        }
        auto call_targets(uint8_t* fn) -> std::vector<uint8_t*>
        {
            uint8_t *b, *e;
            std::vector<uint8_t*> out;
            if (func_range(fn, b, e))
                for (const Call& c : calls_in(b, e)) out.push_back(c.target);
            return out;
        }

        // NUL-terminated strings equal to s, outside the code
        auto find_cstr(std::string_view s) -> std::vector<uint8_t*>
        {
            std::vector<uint8_t*> out;
            for (const Section& sec : g_data)
            {
                if (sec.n < s.size() + 2) continue;
                uint8_t* p = sec.p + 1;
                uint8_t* end = sec.p + sec.n - s.size() - 1;
                while (p < end)
                {
                    p = static_cast<uint8_t*>(std::memchr(p, s[0], end - p));
                    if (!p) break;
                    if (p[-1] == 0 && p[s.size()] == 0 && std::memcmp(p, s.data(), s.size()) == 0) out.push_back(p);
                    ++p;
                }
            }
            return out;
        }

        // sites of rip-relative lea/mov (48|4C 8D|8B modrm=00 reg 101) that point at any of `targets`
        auto rip_refs(const std::vector<uint8_t*>& targets) -> std::vector<uint8_t*>
        {
            std::vector<uint8_t*> out;
            if (targets.empty()) return out;
            std::set<uint8_t*> want(targets.begin(), targets.end());
            uint8_t* end = g_text.p + g_text.n - 7;
            for (uint8_t* p = g_text.p; p < end; ++p)
            {
                if ((p[0] != 0x48 && p[0] != 0x4C) || (p[1] != 0x8D && p[1] != 0x8B) || (p[2] & 0xC7) != 0x05) continue;
                int32_t disp;
                std::memcpy(&disp, p + 3, 4);
                if (want.count(p + 7 + disp)) out.push_back(p);
            }
            return out;
        }

        // the luaL_Reg table holding `member`, as { name -> function }
        auto reg_table(std::string_view member) -> std::map<std::string, uint8_t*>
        {
            std::map<std::string, uint8_t*> best;
            auto entry = [](uint8_t* at, uint64_t& name, uint64_t& fn) {
                std::memcpy(&name, at, 8);
                std::memcpy(&fn, at + 8, 8);
                return in_data(name) && in_text(reinterpret_cast<uint8_t*>(fn));
            };
            for (uint8_t* str : find_cstr(member))
            {
                uint64_t want = reinterpret_cast<uint64_t>(str);
                for (const Section& s : g_data)
                {
                    for (uint8_t* p = s.p; p + 16 <= s.p + s.n; p += 8)
                    {
                        uint64_t v;
                        std::memcpy(&v, p, 8);
                        if (v != want) continue;
                        uint64_t n, f;
                        uint8_t* start = p;
                        while (start - 16 >= s.p && entry(start - 16, n, f)) start -= 16;
                        std::map<std::string, uint8_t*> t;
                        for (uint8_t* q = start; q + 16 <= s.p + s.n && entry(q, n, f); q += 16)
                            t[reinterpret_cast<const char*>(n)] = reinterpret_cast<uint8_t*>(f);
                        if (t.size() > best.size()) best = std::move(t);
                    }
                }
            }
            return best;
        }

        auto fail(const char* why) -> bool
        {
            g_resolve_error = why;
            return false;
        }

        auto resolve_functions() -> bool
        {
            if (!load_image()) return fail("cannot read the game image");

            // luau_compile and luau_load: the REPL compiles, then loads the chunk as "=repl"
            auto repl_sites = rip_refs(find_cstr("=repl"));
            uint8_t *compile = nullptr, *load = nullptr;
            for (uint8_t* site : repl_sites)
            {
                uint8_t *b, *e;
                if (!func_range(site, b, e)) continue;
                uint8_t *before = nullptr, *after = nullptr;
                for (const Call& c : calls_in(b, e))
                {
                    if (c.site < site) before = c.target;
                    else if (!after) after = c.target;
                }
                if (!before || !after) continue;
                if (compile && (compile != before || load != after)) return fail("the =repl sites disagree");
                compile = before, load = after;
            }
            if (!compile) return fail("luau_compile/luau_load not found (=repl)");

            // lua_pushcclosurek: the first call after the game registers its `announce` global
            uint8_t* pushcclosurek = nullptr;
            for (uint8_t* site : rip_refs(find_cstr("announce")))
            {
                uint8_t *b, *e;
                if (!func_range(site, b, e)) continue;
                auto calls = calls_in(site, e);
                if (!calls.empty())
                {
                    pushcclosurek = calls.front().target;
                    break;
                }
            }
            if (!pushcclosurek) return fail("lua_pushcclosurek not found (announce)");

            // Luau's string library: len = tolstring + pushinteger; sub adds pushlstring once
            auto strlib = reg_table("gsub");
            if (!strlib.count("len") || !strlib.count("sub")) return fail("string library table not found");
            auto len_calls = call_targets(strlib["len"]);
            auto sub_calls = call_targets(strlib["sub"]);
            if (len_calls.empty()) return fail("string.len has no calls");
            uint8_t* tolstring = len_calls[0];
            uint8_t* pushlstring = nullptr;
            for (uint8_t* t : sub_calls)
            {
                if (t == tolstring || std::count(len_calls.begin(), len_calls.end(), t) || std::count(sub_calls.begin(), sub_calls.end(), t) != 1) continue;
                if (pushlstring) return fail("string.sub: more than one pushlstring candidate");
                pushlstring = t;
            }
            if (!pushlstring) return fail("lua_pushlstring not found (string.sub)");

            // lua_error: the last call of the base library's error()
            auto baselib = reg_table("gcinfo");
            if (!baselib.count("error")) return fail("base library table not found");
            auto err_calls = call_targets(baselib["error"]);
            if (err_calls.empty()) return fail("error() has no calls");
            uint8_t* error = err_calls.back();

            // lua_pcall: the first function near the API (pushcclosurek) that calls into
            // the protected-call code ("error in error handling"); lua_cpcall comes after it
            std::set<uint8_t*> pcall_core;
            for (uint8_t* site : rip_refs(find_cstr("error in error handling")))
            {
                uint8_t *b, *e;
                if (func_range(site, b, e)) pcall_core.insert(b);
            }
            if (pcall_core.empty()) return fail("luaD_pcall not found");
            uint8_t* pcall = nullptr;
            for (uint8_t* p = pushcclosurek - 0x4000; p < pushcclosurek + 0x4000 && !pcall; ++p)
            {
                if (!in_text(p) || !is_func_start(p)) continue;
                for (uint8_t* t : call_targets(p))
                    if (pcall_core.count(t))
                    {
                        pcall = p;
                        break;
                    }
            }
            if (!pcall) return fail("lua_pcall not found");

            // free: the REPL frees luau_compile's buffer with an indirect call right after
            // luau_load; read the import it calls through. On Linux the game imports
            // the C library's free.
            void* freefn = nullptr;
#ifdef _WIN32
            for (uint8_t* site : repl_sites)
            {
                uint8_t *b, *e;
                if (!func_range(site, b, e)) continue;
                for (uint8_t* p = site; p + 6 < e && p < site + 0x40; ++p)
                    if (p[0] == 0xFF && p[1] == 0x15) // call qword ptr [rip+disp]
                    {
                        int32_t disp;
                        std::memcpy(&disp, p + 2, 4);
                        freefn = *reinterpret_cast<void**>(p + 6 + disp);
                        break;
                    }
                if (freefn) break;
            }
#else
            freefn = reinterpret_cast<void*>(&::free);
#endif
            if (!freefn) return fail("free not found");

            G.compile = reinterpret_cast<luau_compile_t>(compile);
            G.load = reinterpret_cast<luau_load_t>(load);
            G.pcall = reinterpret_cast<lua_pcall_t>(pcall);
            G.pushcclosurek = reinterpret_cast<lua_pushcclosurek_t>(pushcclosurek);
            G.tolstring = reinterpret_cast<lua_tolstring_t>(tolstring);
            G.pushlstring = reinterpret_cast<lua_pushlstring_t>(pushlstring);
            G.error = reinterpret_cast<lua_error_t>(error);
            G.free = reinterpret_cast<void (*)(void*)>(freefn);
            auto offset = [](void* p) { return reinterpret_cast<uintptr_t>(p) - g_base; };
            g_found = {{"luau_compile", offset(compile)},
                       {"luau_load", offset(load)},
                       {"lua_pcall", offset(pcall)},
                       {"lua_pushcclosurek", offset(pushcclosurek)},
                       {"lua_tolstring", offset(tolstring)},
                       {"lua_pushlstring", offset(pushlstring)},
                       {"lua_error", offset(error)}};
            return true;
        }

        // ---- the world's state ----
        // lua_State: top +8, base +0x10, global +0x18 (Luau's layout). The path from the
        // world's script subsystem to it is found by scanning pointer chains of up to
        // three steps (subsystem +A -> context, +B -> holder, +C -> L); a state is
        // valid when its type tag is a thread's, its stack is sane and its global
        // state's main thread points back at it. The path found is kept.
        struct Path
        {
            int depth = 0; // 0: not found yet
            int off[3]{};
        };
        Path g_path;
        int g_off_main = -1;

        auto valid_state(uintptr_t L, int& main_off) -> bool
        {
            uint8_t tt = 0;
            uintptr_t g = 0, top = 0, base = 0;
            if (!peek(L, tt) || tt != 10) return false; // LUA_TTHREAD, with the integer type
            if (!peek(L + 8, top) || !peek(L + 0x10, base) || top < base || top - base > (1u << 24)) return false;
            if (!peek(L + 0x18, g) || !g) return false;
            if (main_off >= 0)
            {
                uintptr_t m = 0;
                return peek(g + main_off, m) && m == L;
            }
            for (int off = 0x100; off < 0x1000; off += 8)
            {
                uintptr_t m = 0;
                if (peek(g + off, m) && m == L)
                {
                    main_off = off;
                    return true;
                }
            }
            return false;
        }

        auto follow(uintptr_t from, const Path& path) -> uintptr_t
        {
            uintptr_t p = from;
            for (int i = 0; i < path.depth; ++i)
            {
                uintptr_t next = 0;
                if (!peek(p + path.off[i], next) || !next) return 0;
                p = next;
            }
            return p;
        }

        auto find_state(uintptr_t subsystem) -> GL*
        {
            if (g_path.depth)
            {
                uintptr_t L = follow(subsystem, g_path);
                return L && valid_state(L, g_off_main) ? reinterpret_cast<GL*>(L) : nullptr;
            }
            // the shortest chain first; the first step skips UObject's own fields
            auto try_path = [&](const Path& path) -> GL* {
                int main_off = g_off_main;
                uintptr_t L = follow(subsystem, path);
                if (!L || !valid_state(L, main_off)) return nullptr;
                g_path = path;
                g_off_main = main_off;
                return reinterpret_cast<GL*>(L);
            };
            for (int a = 0x28; a < 0x200; a += 8)
                if (GL* L = try_path({1, {a}})) return L;
            for (int a = 0x28; a < 0x200; a += 8)
                for (int b = 0; b < 0x100; b += 8)
                    if (GL* L = try_path({2, {a, b}})) return L;
            for (int a = 0x28; a < 0x200; a += 8)
            {
                uintptr_t first = 0;
                if (!peek(subsystem + a, first) || !first) continue;
                for (int b = 0; b < 0x100; b += 8)
                    for (int c = 0; c < 0x40; c += 8)
                        if (GL* L = try_path({3, {a, b, c}})) return L;
            }
            return nullptr;
        }

        auto g_gettop(GL* L) -> int
        {
            auto* p = reinterpret_cast<uint8_t*>(L);
            return static_cast<int>((*reinterpret_cast<uintptr_t*>(p + 8) - *reinterpret_cast<uintptr_t*>(p + 0x10)) / 16);
        }
        auto g_droptop(GL* L, int n) -> void // only ever shrinks, like lua_settop(L, n)
        {
            auto* p = reinterpret_cast<uint8_t*>(L);
            *reinterpret_cast<uintptr_t*>(p + 8) = *reinterpret_cast<uintptr_t*>(p + 0x10) + static_cast<uintptr_t>(n) * 16;
        }

        auto compile(std::string_view src) -> std::string
        {
            size_t n = 0;
            char* bc = G.compile(src.data(), src.size(), nullptr, &n);
            std::string out(bc ? bc : "", bc ? n : 0);
            if (bc) G.free(bc);
            return out;
        }

        // Runs compiled chunk `bc` with `nargs` string arguments, then `extra` as a C
        // function argument if given; `out` is its one result as a string.
        auto run_bytecode(GL* L, const std::string& bc, const std::string* args, int nargs, std::string& out, gl_CFunction extra = nullptr) -> bool
        {
            int top = g_gettop(L);
            if (G.load(L, "=BrickadiaBridge", bc.data(), bc.size(), 0) != 0)
            {
                size_t n = 0;
                const char* s = G.tolstring(L, -1, &n);
                out.assign(s ? s : "load failed", s ? n : 11);
                g_droptop(L, top);
                return false;
            }
            for (int i = 0; i < nargs; ++i) G.pushlstring(L, args[i].data(), args[i].size());
            if (extra) G.pushcclosurek(L, extra, "ue4ss_native", 0, nullptr);
            int status = G.pcall(L, nargs + (extra ? 1 : 0), 1, 0);
            size_t n = 0;
            const char* s = G.tolstring(L, -1, &n);
            out.assign(s ? s : "", s ? n : 0);
            g_droptop(L, top);
            return status == 0;
        }

        // ---- self-test: every function used, checked against known answers on the live state ----
        auto selftest_upper(GL* L) -> int
        {
            size_t n = 0;
            const char* s = G.tolstring(L, 1, &n);
            std::string u(s ? s : "", s ? n : 0);
            for (char& c : u) c = static_cast<char>(std::toupper(static_cast<unsigned char>(c)));
            G.pushlstring(L, u.data(), u.size());
            return 1;
        }
        auto selftest_throw(GL* L) -> int
        {
            // nothing here has a destructor: lua_error leaves this frame by unwinding
            static const char kMsg[] = "thrown from C";
            G.pushlstring(L, kMsg, sizeof kMsg - 1);
            G.error(L);
            return 0;
        }
        auto selftest(GL* L, std::string& why) -> bool
        {
            std::string out;
            if (!run_bytecode(L, compile("return 'ok' .. (1 + 1)"), nullptr, 0, out) || out != "ok2") return why = "self-test: run returned [" + out + "]", false;
            if (run_bytecode(L, compile("error('boom', 0)"), nullptr, 0, out) || out != "boom") return why = "self-test: error returned [" + out + "]", false;
            std::string arg = "a\"b c";
            if (!run_bytecode(L, compile("local s, f = ... return f(s)"), &arg, 1, out, selftest_upper) || out != "A\"B C")
                return why = "self-test: C function returned [" + out + "]", false;
            if (run_bytecode(L, compile("local f = ... return f()"), nullptr, 0, out, selftest_throw) || out != "thrown from C")
                return why = "self-test: lua_error returned [" + out + "]", false;
            return true;
        }

        bool g_tested = false;
        GL* g_state = nullptr;
        int g_installs = 0;
        int g_depth = 0; // calls into the game's VM we are inside
        NativeHandler g_handler = nullptr;

        auto ready_state(uintptr_t subsystem, std::string& why) -> GL*
        {
            if (!g_tried)
            {
                g_tried = true;
                g_resolved = resolve_functions();
            }
            if (!g_resolved) return why = g_resolve_error, nullptr;
            GL* L = find_state(subsystem);
            if (!L) return why = "no Luau state found behind the script subsystem", nullptr;
            if (!g_tested)
            {
                // functions that fail the test are wrong for this build: never call them again
                if (!selftest(L, why))
                {
                    g_resolved = false;
                    g_resolve_error = why;
                    return nullptr;
                }
                g_tested = true;
            }
            return L;
        }

        // ue4ss_native(name, payload) in the game's Luau
        auto native_dispatch(GL* L) -> int
        {
            int argc = g_gettop(L);
            size_t name_n = 0, payload_n = 0;
            const char* name = argc >= 1 ? G.tolstring(L, 1, &name_n) : nullptr;
            const char* payload = argc >= 2 ? G.tolstring(L, 2, &payload_n) : nullptr;
            std::string result;
            if (!g_handler) result = R"({"ok":false,"error":"no handler"})";
            else result = g_handler(std::string_view{name ? name : "", name ? name_n : 0}, std::string_view{payload ? payload : "", payload ? payload_n : 0});
            g_droptop(L, argc);
            G.pushlstring(L, result.data(), result.size());
            return 1;
        }
    } // namespace

    namespace
    {
        // Luau's Table starts { tt, marked, memcat, tmcache, readonly, safeenv, ... }
        constexpr uintptr_t TABLE_READONLY = 4;

        auto run(GL* L, std::string_view src, std::string& out) -> bool
        {
            return run_bytecode(L, compile(src), nullptr, 0, out);
        }

        // The game freezes the globals of each world's state, so mods can't add to
        // them. The runtime adds one, UE4SS, between clearing the table's readonly
        // flag and setting it again; table.isfrozen checks both, so a Table layout
        // that differs from Luau's stops here instead of writing the wrong byte.
        auto with_globals_unfrozen(GL* L, std::string_view runtime, std::string& out, std::string& why) -> bool
        {
            std::string probe;
            if (!run(L, "return tostring(_G) .. ' ' .. tostring(table.isfrozen(_G))", probe)) return why = "globals: " + probe, false;
            auto space = probe.rfind(' ');
            auto hex = probe.find("0x");
            if (space == std::string::npos || hex == std::string::npos || hex > space) return why = "globals: unexpected [" + probe + "]", false;
            bool frozen = probe.substr(space + 1) == "true";
            if (!frozen)
            {
                if (run_bytecode(L, compile(runtime), nullptr, 0, out, native_dispatch)) return true;
                why = "the runtime failed: " + out;
                return false;
            }
            uintptr_t table = std::strtoull(probe.c_str() + hex + 2, nullptr, 16);
            uint8_t flag = 0;
            if (!peek(table + TABLE_READONLY, flag) || flag != 1) return why = "globals: the readonly flag is not where Luau keeps it", false;
            auto* byte = reinterpret_cast<uint8_t*>(table + TABLE_READONLY);
            *byte = 0;
            std::string check;
            if (!run(L, "return tostring(table.isfrozen(_G))", check) || check != "false")
            {
                *byte = 1;
                return why = "globals: clearing the readonly flag did not unfreeze them", false;
            }
            bool ok = run_bytecode(L, compile(runtime), nullptr, 0, out, native_dispatch);
            *byte = 1;
            if (!run(L, "return tostring(table.isfrozen(_G))", check) || check != "true") return why = "globals: could not freeze them again", false;
            if (!ok) why = "the runtime failed: " + out;
            return ok;
        }
    } // namespace

    auto attach(uintptr_t subsystem, std::string_view runtime, NativeHandler handler, bool& installed, std::string& why) -> bool
    {
        installed = false;
        GL* L = ready_state(subsystem, why);
        if (!L) return false;
        if (L == g_state) return true;
        g_handler = handler;
        if (!runtime.empty())
        {
            std::string out;
            if (!with_globals_unfrozen(L, runtime, out, why)) return false;
            ++g_installs;
            installed = true;
        }
        g_state = L;
        return true;
    }

    auto still_attached(uintptr_t subsystem) -> bool
    {
        return g_state && g_resolved && find_state(subsystem) == g_state;
    }

    auto runtime_present() -> bool
    {
        if (!g_state) return false;
        // compiled once: each check is one load and one call of a tiny chunk
        static const std::string check = compile("return if rawget(_G, 'UE4SS') then 'y' else 'n'");
        std::string out;
        return run_bytecode(g_state, check, nullptr, 0, out) && out == "y";
    }

    auto detach() -> void
    {
        g_state = nullptr;
    }

    auto eval(std::string_view code, std::string& out) -> bool
    {
        if (!g_state)
        {
            out = "the game's Luau is not attached";
            return false;
        }
        if (g_depth > 8)
        {
            out = "too deeply nested";
            return false;
        }
        std::string src = "local r = table.pack((function() " + std::string{code} + "\nend)()) for i = 1, r.n do r[i] = tostring(r[i]) end return table.concat(r, '\\t')";
        ++g_depth;
        bool ok = run_bytecode(g_state, compile(src), nullptr, 0, out);
        --g_depth;
        return ok;
    }

    auto state() -> uintptr_t
    {
        return reinterpret_cast<uintptr_t>(g_state);
    }

    auto installs() -> int
    {
        return g_installs;
    }

    auto found() -> const std::map<std::string, uintptr_t>&
    {
        return g_found;
    }

    auto resolve_error() -> const std::string&
    {
        return g_resolve_error;
    }

    auto gave_up() -> bool
    {
        return g_tried && !g_resolved;
    }
} // namespace omegga_luau
