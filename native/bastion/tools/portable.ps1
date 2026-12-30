# Bundle a runnable local Windows build with the release engine of the installed Godot, without touching the web distribution.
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
    # The editor build starts almost a second later. Scripts run with --script need it, the game does not.
    $binary = node native/bastion/tools/template.mjs
    New-Item -Path $project -ItemType Directory -Force | Out-Null
    cargo build --release --locked --manifest-path native/bastion/Cargo.toml
    node native/bastion/tools/stage.mjs --compact
    Get-ChildItem -LiteralPath $stage -Force | ForEach-Object {
        if ($_.Name -in 'data', 'compact', 'engine.exe') { return }
        Copy-Item -LiteralPath $_.FullName -Destination $project -Recurse -Force
    }
    $data = Join-Path $project 'data'
    New-Item -Path $data -ItemType Directory -Force | Out-Null
    $report = Get-Content -Raw native/bastion/target/compact.json | ConvertFrom-Json
    foreach ($name in $report.omitted) {
        $old = Join-Path $data $name
        if (Test-Path -LiteralPath $old -PathType Leaf) { Remove-Item -LiteralPath $old }
    }
    Get-ChildItem -LiteralPath "$stage/compact" -Force | ForEach-Object {
        $previous = Join-Path $data $_.Name
        if (!$_.PSIsContainer -and (Test-Path -LiteralPath $previous -PathType Leaf)) {
            Remove-Item -LiteralPath $previous
        }
        Copy-Item -LiteralPath $_.FullName -Destination $data -Recurse -Force
    }
    $runtime = Join-Path $project 'engine.exe'
    if (Test-Path -LiteralPath $runtime -PathType Leaf) { Remove-Item -LiteralPath $runtime }
    [System.IO.File]::Copy($binary, $runtime)
    godot_console.exe --headless --path $project --script "$PSScriptRoot/license.gd" -- "$project/Godot-LICENSE.txt"
    '1 ICON "games/bastion3d/src-tauri/icons/icon.ico"' | Set-Content -Encoding ascii native/bastion/target/game.rc
    & $rc.FullName /nologo /fo native/bastion/target/game.res native/bastion/target/game.rc
    $resource = "link-arg=$root/native/bastion/target/game.res"
    rustc --edition 2024 -O "$PSScriptRoot/launch.rs" -C $resource -o "$base/尸潮孤城-Godot.exe"
    Copy-Item -LiteralPath "$base/尸潮孤城-Godot.exe" "$base/尸潮孤城-测试地图.exe" -Force
    Copy-Item -LiteralPath "$base/尸潮孤城-Godot.exe" "$base/尸潮孤城-技能仓库.exe" -Force
    Copy-Item -LiteralPath "$base/尸潮孤城-Godot.exe" "$base/尸潮孤城-技能仓库-光环.exe" -Force
    foreach ($shelf in "绝技", "召唤") {
        Copy-Item -LiteralPath "$base/尸潮孤城-Godot.exe" "$base/尸潮孤城-技能仓库-$shelf.exe" -Force
    }
    Copy-Item -LiteralPath "$base/尸潮孤城-Godot.exe" "$base/尸潮孤城-幻翼.exe" -Force
} finally {
    Pop-Location
}
