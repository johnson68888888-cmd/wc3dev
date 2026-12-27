//! Open the bundled engine and project regardless of the working directory.
#![windows_subsystem = "windows"]
use std::{
    env, io,
    process::{Command, ExitCode},
};
fn main() -> io::Result<ExitCode> {
    let exe = env::current_exe()?;
    let dir = exe.parent().unwrap().join("BastionGodot");
    let status = Command::new(dir.join("engine.exe"))
        .current_dir(&dir)
        .arg("--path")
        .arg(&dir)
        .args(env::args_os().skip(1))
        .status()?;
    Ok(if status.success() { ExitCode::SUCCESS } else { ExitCode::FAILURE })
}
