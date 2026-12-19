# Build the Windows runtime this plugin installs: UE4SS.dll, the dwmapi.dll
# proxy that loads it into the server, and the BrickadiaBridge mod as main.dll.
# UE4SS is upstream RE-UE4SS at the commits in patches/windows/*.base plus the
# patches there, applied in this order:
#
#   RE-UE4SS-brickadia.patch   Brickadia's overlay (settings, layouts, signatures),
#                              build fixes, the proxy that loads UE4SS only when
#                              OMEGGA_UE4SS_DIR names its directory, and Lua's C API
#                              exported from UE4SS.dll for C++ mods
#   RE-UE4SS-xmake.patch       xmake fixes for this base (upstream CI builds with CMake)
#   UEPseudo-compactset.patch  compact TSet/TMap storage, as Brickadia builds them
#   UEPseudo-ue59.patch        accept engine 5.9, build UEPseudo as C++23
#
#   pwsh native/build.ps1 [work dir]     (default: native/work)
#
# Produces runtime/ (what the plugin uses): the win64 entries of PLATFORMS in
# src/runtime-keys.ts. CI publishes the same three binaries to the `runtime`
# release by content key. This file is part of the win64 ue4ss key, so editing
# it changes that key.
#
# Needs MSVC (xmake finds it, or run from a developer shell), xmake, Rust, git,
# and SSH access to github.com/Re-UE4SS/UEPseudo, which is gated behind the Epic
# Games GitHub link, so HTTPS clones of it fail.
#
# The patched tree is made once per set of patches (the stamp next to it names
# them), so a rerun only rebuilds what changed; delete the work dir to start over.
param([string] $Work = (Join-Path $PSScriptRoot 'work'))
$ErrorActionPreference = 'Stop'

$root = Split-Path $PSScriptRoot
$patches = Join-Path $PSScriptRoot 'patches/windows'
$Work = [IO.Path]::GetFullPath($Work)
$src = Join-Path $Work 'RE-UE4SS'
$stamp = Join-Path $Work 'RE-UE4SS.stamp'
$mode = 'Game__Shipping__Win64'

# a native command, failing the build on a nonzero exit
function Run {
    $exe, $rest = $args
    & $exe @rest
    if ($LASTEXITCODE -ne 0) { throw "$exe $($rest -join ' ') failed with exit code $LASTEXITCODE" }
}

# the patches apply to the files as committed, and git on Windows (CI's included)
# checks text out with CRLF unless told not to; this reaches submodule clones too
$env:GIT_CONFIG_COUNT = '1'
$env:GIT_CONFIG_KEY_0 = 'core.autocrlf'
$env:GIT_CONFIG_VALUE_0 = 'false'
# xmake's packages and repositories live in the work dir, so CI's cache of it
# keeps them, and a fresh work dir is a clean build
if (-not $env:XMAKE_GLOBALDIR) { $env:XMAKE_GLOBALDIR = Join-Path $Work 'xmake-global' }

New-Item -ItemType Directory -Force $Work | Out-Null
$wanted = (Get-ChildItem $patches -File | Sort-Object Name | ForEach-Object {
        "$($_.Name) $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)"
    }) -join "`n"
$have = if (Test-Path $stamp) { Get-Content -Raw $stamp } else { '' }
if (-not (Test-Path $src) -or $have -ne $wanted) {
    # made under another name and moved into place once it is complete, so a
    # failed or interrupted setup is never taken for a finished one
    $tmp = "$src.tmp"
    foreach ($dir in $src, $tmp) { if (Test-Path $dir) { Remove-Item -Recurse -Force $dir } }
    Remove-Item -Force -ErrorAction SilentlyContinue $stamp
    Run git clone --quiet --no-checkout https://github.com/UE4SS-RE/RE-UE4SS.git $tmp
    Run git -C $tmp checkout --quiet (Get-Content "$patches/RE-UE4SS.base").Trim()
    Run git -C $tmp submodule init
    Run git -C $tmp config submodule.deps/first/Unreal.url git@github.com:Re-UE4SS/UEPseudo.git
    Run git -C $tmp config submodule.deps/first/patternsleuth.url https://github.com/trumank/patternsleuth.git
    Run git -C $tmp submodule update --recursive
    $unreal = Join-Path $tmp 'deps/first/Unreal'
    $pinned = (Get-Content "$patches/UEPseudo.base").Trim()
    if ((git -C $unreal rev-parse HEAD) -ne $pinned) { throw "deps/first/Unreal is not at $pinned" }
    Run git -C $tmp apply --whitespace=nowarn "$patches/RE-UE4SS-brickadia.patch"
    Run git -C $tmp apply --whitespace=nowarn "$patches/RE-UE4SS-xmake.patch"
    Run git -C $unreal apply --whitespace=nowarn "$patches/UEPseudo-compactset.patch"
    Run git -C $unreal apply --whitespace=nowarn "$patches/UEPseudo-ue59.patch"
    Move-Item $tmp $src
    Set-Content -LiteralPath $stamp -Value $wanted -NoNewline
}

# the mod builds inside the tree, as cppmods/BrickadiaBridge (the patched
# cppmods/xmake.lua includes it when it is there); robocopy only copies files that
# changed, so an unchanged mod isn't rebuilt
robocopy (Join-Path $PSScriptRoot 'BrickadiaBridge') (Join-Path $src 'cppmods/BrickadiaBridge') /MIR /NJH /NJS /NFL /NDL /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "copying the mod into the tree failed (robocopy $LASTEXITCODE)" }

# from inside the tree: xmake puts its .xmake config and the tree's relative
# build dir (Intermediates) under the current directory, whatever -P says
Push-Location $src
try {
    # explicit, or xmake picks mingw when started from a Git Bash or MSYS shell
    Run xmake f -P $src -p windows -a x64 -m $mode -y
    # the proxy's sources are generated by proxy_generator after it builds, so it
    # goes first; building both at once can compile the proxy before they exist
    Run xmake build -P $src -y proxy_generator
    Run xmake build -P $src -y proxy
    Run xmake build -P $src -y UE4SS
    Run xmake build -P $src -y BrickadiaBridge
}
finally {
    Pop-Location
}

$bin = Join-Path $src "Binaries/$mode"
$runtime = Join-Path $root 'runtime'
if (Test-Path $runtime) { Remove-Item -Recurse -Force $runtime }
New-Item -ItemType Directory -Force (Join-Path $runtime 'BrickadiaBridge') | Out-Null
Copy-Item (Join-Path $bin 'UE4SS/UE4SS.dll') (Join-Path $runtime 'UE4SS.dll')
Copy-Item (Join-Path $bin 'proxy/dwmapi.dll') (Join-Path $runtime 'dwmapi.dll')
Copy-Item (Join-Path $bin 'BrickadiaBridge/main.dll') (Join-Path $runtime 'BrickadiaBridge/main.dll')
Copy-Item (Join-Path $root 'LICENSE-UE4SS') (Join-Path $runtime 'LICENSE-UE4SS')
# the plugin uses a local build as it is and never downloads over it; delete
# runtime/ to go back to the published binaries
New-Item -ItemType File -Force (Join-Path $runtime '.local') | Out-Null
Get-ChildItem -Recurse -File $runtime | Format-Table Length, FullName -AutoSize
