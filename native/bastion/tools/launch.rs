//! Open the bundled game, laboratory or skill shelf according to the launcher's filename.
#![windows_subsystem = "windows"]
use std::{
    env, io,
    process::{Command, ExitCode},
};
fn main() -> io::Result<ExitCode> {
    let exe = env::current_exe()?;
    let dir = exe.parent().unwrap().join("BastionGodot");
    let name = exe.file_stem().unwrap_or_default().to_string_lossy();
    let extra: &[&str] = if name.contains("技能仓库-光环") {
        &["--", "lab", "skills", "auras"]
    } else if name.contains("技能仓库-召唤") {
        &["--", "lab", "skills", "summons"]
    } else if name.contains("技能仓库-绝技") {
        &["--", "lab", "skills", "arts"]
    } else if name.contains("幻翼") {
        &["--", "lab", "skills", "wings"]
    } else if name.contains("技能仓库") {
        &["--", "lab", "skills"]
    } else if name.contains("测试地图") {
        &["--", "lab"]
    } else {
        &[]
    };
    let status = Command::new(dir.join("engine.exe"))
        // The release engine takes no --path. It opens the project in its working directory.
        .current_dir(&dir)
        .args(env::args_os().skip(1))
        .args(extra)
        .status()?;
    Ok(if status.success() { ExitCode::SUCCESS } else { ExitCode::FAILURE })
}
