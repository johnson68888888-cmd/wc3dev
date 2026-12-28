//! Open the bundled engine and project regardless of the working directory. A copy of this program named after the model
//! laboratory (测试地图) opens that instead of the menu.
#![windows_subsystem = "windows"]
use std::{
    env, io,
    process::{Command, ExitCode},
};
fn main() -> io::Result<ExitCode> {
    let exe = env::current_exe()?;
    let dir = exe.parent().unwrap().join("BastionGodot");
    let lab = exe.file_stem().is_some_and(|n| n.to_string_lossy().contains("测试地图"));
    let status = Command::new(dir.join("engine.exe"))
        .current_dir(&dir)
        .arg("--path")
        .arg(&dir)
        .args(env::args_os().skip(1))
        .args(if lab { &["--", "lab"][..] } else { &[] })
        .status()?;
    Ok(if status.success() { ExitCode::SUCCESS } else { ExitCode::FAILURE })
}
