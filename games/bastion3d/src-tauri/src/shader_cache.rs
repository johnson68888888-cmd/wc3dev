//! WebView2 keeps compiled shaders in a cache capped at about 10 MB, and one build of the game fills 9.5 MB of it.
//! A cache full of an older build's shaders takes few new ones, so every start would compile again: a new exe
//! starts with an empty cache. (Chromium's `--gpu-disk-cache-size-kb` does not change this cap.)
use std::fs;
use std::path::Path;
use std::time::UNIX_EPOCH;

const CACHE: &str = "EBWebView/Default/DawnWebGPUCache";
const STAMP: &str = "shader-cache-build.txt";

/// What tells one exe from the next: its size and modification time.
fn exe_stamp() -> Option<String> {
    let meta = fs::metadata(std::env::current_exe().ok()?).ok()?;
    let modified = meta.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    Some(format!("{}-{}", meta.len(), modified.as_millis()))
}

fn clear_if_new(data: &Path, stamp: &str) -> std::io::Result<()> {
    let file = data.join(STAMP);
    if fs::read_to_string(&file).is_ok_and(|s| s == stamp) {
        return Ok(());
    }
    let cache = data.join(CACHE);
    if cache.exists() {
        // the rename fails while another window of the game uses the cache: the next start tries again
        let old = cache.with_extension("old");
        fs::rename(&cache, &old)?;
        fs::remove_dir_all(&old)?;
    }
    fs::create_dir_all(data)?;
    fs::write(&file, stamp)
}

/// Empties the shader cache once per new exe. Call before the webview starts; a failure only costs loading time.
pub fn clear_for_new_build(identifier: &str) {
    if let (Some(local), Some(stamp)) = (std::env::var_os("LOCALAPPDATA"), exe_stamp()) {
        let _ = clear_if_new(&Path::new(&local).join(identifier), &stamp);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clears_only_the_shader_cache_and_once_per_build() {
        let data =
            std::env::temp_dir().join(format!("bastion3d-cache-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&data);
        let shader = data.join(CACHE).join("data_0");
        let save = data.join("saves/slot0.bin");
        fs::create_dir_all(shader.parent().unwrap()).unwrap();
        fs::create_dir_all(save.parent().unwrap()).unwrap();
        fs::write(&shader, b"old").unwrap();
        fs::write(&save, b"save").unwrap();

        clear_if_new(&data, "build-1").unwrap();
        assert!(!shader.exists());
        assert!(save.exists());

        fs::create_dir_all(shader.parent().unwrap()).unwrap();
        fs::write(&shader, b"new").unwrap();
        clear_if_new(&data, "build-1").unwrap();
        assert!(shader.exists());
        clear_if_new(&data, "build-2").unwrap();
        assert!(!shader.exists());
        let _ = fs::remove_dir_all(&data);
    }
}
