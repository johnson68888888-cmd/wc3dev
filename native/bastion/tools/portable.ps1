# Bundle a runnable local Windows build with the installed engine, without touching the web distribution.
param([string]$Destination = "shots/godot-native")
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = (Resolve-Path "$PSScriptRoot/../../..").Path
Push-Location $root
try {
    $base = [System.IO.Path]::GetFullPath($Destination, $root)
    $project = Join-Path $base 'BastionGodot'
    $stage = Join-Path $root 'native/bastion/out'
    $rc = Get-ChildItem "C:/Program Files (x86)/Windows Kits/10/bin/*/x64/rc.exe" | Select-Object -Last 1
    $engine = Get-Item -LiteralPath (Get-Command godot.exe).Source
    $binary = if ($engine.LinkType) { $engine.ResolveLinkTarget($true).FullName } else { $engine.FullName }
    New-Item -Path $project -ItemType Directory -Force | Out-Null
    cargo build --release --locked --manifest-path native/bastion/Cargo.toml
    node native/bastion/tools/stage.mjs
    Get-ChildItem -LiteralPath $stage -Force | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination $project -Recurse -Force
    }
    [System.IO.File]::Copy($binary, (Join-Path $project 'engine.exe'), $true)
    godot_console.exe --headless --path $project --script "$PSScriptRoot/license.gd" -- "$project/Godot-LICENSE.txt"
    '1 ICON "games/bastion3d/src-tauri/icons/icon.ico"' | Set-Content -Encoding ascii native/bastion/target/game.rc
    & $rc.FullName /nologo /fo native/bastion/target/game.res native/bastion/target/game.rc
    rustc --edition 2024 -O "$PSScriptRoot/launch.rs" -C "link-arg=$root/native/bastion/target/game.res" -o "$base/尸潮孤城-Godot.exe"
    Copy-Item -LiteralPath "$base/尸潮孤城-Godot.exe" "$base/尸潮孤城-测试地图.exe" -Force
    Copy-Item -LiteralPath "$base/尸潮孤城-Godot.exe" "$base/尸潮孤城-技能仓库.exe" -Force
} finally {
    Pop-Location
}
