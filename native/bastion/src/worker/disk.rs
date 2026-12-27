//! Save the small local UI record beside the world in one atomic replacement.
use super::*;
use std::{
    fs::{self, File},
    io::Write,
    path::Path,
};
#[derive(serde::Deserialize)]
struct Local {
    camera: [f32; 3],
    orbit: [f32; 2],
    level: f32,
}
fn local(header: &str) -> Result<(), &'static str> {
    let value: Local = serde_json::from_str(header).map_err(|_| "存档的本机设置无效")?;
    if header.contains(['\r', '\n'])
        || !value.camera.iter().chain(&value.orbit).all(|f| f.is_finite())
        || !(0.0..=3.).contains(&value.level)
    {
        return Err("存档的本机设置无效");
    }
    Ok(())
}
pub(super) fn save(s: &Session, path: &Path, header: &str) -> Result<String, &'static str> {
    if s.game.s.end != 0 {
        return Err("战役已结束");
    }
    local(header)?;
    write(path, Some(header), &s.snapshot())
}
pub(super) fn write(path: &Path, header: Option<&str>, data: &str) -> Result<String, &'static str> {
    let mut name = path.as_os_str().to_owned();
    name.push(".tmp");
    let name = Path::new(&name);
    let write = || -> std::io::Result<()> {
        let mut out = File::create(name)?;
        if let Some(header) = header {
            writeln!(out, "{header}")?
        }
        out.write_all(data.as_bytes())?;
        out.sync_all()?;
        drop(out);
        fs::rename(name, path)
    };
    if write().is_err() {
        let _ = fs::remove_file(name);
        return Err("保存失败，原存档保留");
    }
    Ok(String::new())
}
pub(super) fn open(s: &mut Session, path: &Path) -> Result<String, &'static str> {
    let data = fs::read_to_string(path).map_err(|_| "存档无法读取")?;
    let (header, state) = data.split_once('\n').ok_or("存档缺少本机设置")?;
    local(header)?;
    s.game.load(&s.rules, state)?;
    Ok(header.to_owned())
}
