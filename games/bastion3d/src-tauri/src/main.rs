// The desktop client: opens the game page in WebView2; fullscreen, cursor and save-file commands for it.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod shader_cache;
mod shared_file;

use std::fs;
use std::path::{Path, PathBuf};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, CursorIcon, Manager, Window};

#[tauri::command]
fn is_fullscreen(window: Window) -> Result<bool, String> {
    window.is_fullscreen().map_err(|e| e.to_string())
}

/// Switches native fullscreen, then shows the arrow at once: the window class has no cursor of its own (tao), so
/// while the webview is being resized to the new size the pointer could be left with none until it moved.
fn apply_fullscreen(window: &Window, on: bool) -> Result<bool, String> {
    window.set_fullscreen(on).map_err(|e| e.to_string())?;
    let _ = window.set_cursor_visible(true);
    let _ = window.set_cursor_icon(CursorIcon::Default);
    Ok(on)
}

#[tauri::command]
fn set_fullscreen(window: Window, fullscreen: bool) -> Result<bool, String> {
    apply_fullscreen(&window, fullscreen)
}

#[tauri::command]
fn toggle_fullscreen(window: Window) -> Result<bool, String> {
    let next = !window.is_fullscreen().map_err(|e| e.to_string())?;
    apply_fullscreen(&window, next)
}

/// The launcher's 退出游戏: closes the desktop client.
#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

/// 鼠标锁定: confines the OS cursor to the window (true) or frees it; the cursor never moves.
#[tauri::command]
fn set_cursor_grab(window: Window, grab: bool) -> Result<(), String> {
    window.set_cursor_grab(grab).map_err(|e| e.to_string())
}

fn valid_slot(slot: &str) -> bool {
    !slot.is_empty()
        && slot.len() <= 64
        && slot
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

fn slot_path(dir: &Path, slot: &str) -> Result<PathBuf, String> {
    if !valid_slot(slot) {
        return Err(format!("invalid save slot: {slot}"));
    }
    Ok(dir.join(format!("{slot}.bin")))
}

fn save_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    Ok(base.join("saves"))
}

fn write_atomic(dir: &Path, slot: &str, data: &[u8]) -> Result<(), String> {
    let path = slot_path(dir, slot)?;
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let tmp = dir.join(format!("{slot}.bin.tmp"));
    fs::write(&tmp, data).map_err(|e| e.to_string())?;
    if path.exists() {
        let _ = fs::remove_file(&path);
    }
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

fn read_slot_file(dir: &Path, slot: &str) -> Result<Vec<u8>, String> {
    let path = slot_path(dir, slot)?;
    match fs::read(&path) {
        Ok(bytes) => Ok(bytes),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Vec::new()),
        Err(e) => Err(e.to_string()),
    }
}

fn remove_slot_file(dir: &Path, slot: &str) -> Result<(), String> {
    let path = slot_path(dir, slot)?;
    match fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

/// Writes raw binary save bytes asynchronously off the UI thread with atomic rename.
#[tauri::command]
async fn save_slot(app: AppHandle, req: Request<'_>) -> Result<bool, String> {
    let slot = req
        .headers()
        .get("x-slot")
        .and_then(|v| v.to_str().ok())
        .ok_or_else(|| "missing x-slot header".to_string())?
        .to_string();
    let bytes = match req.body() {
        InvokeBody::Raw(data) => data.clone(),
        _ => return Err("expected raw binary save payload".to_string()),
    };
    let dir = save_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || write_atomic(&dir, &slot, &bytes))
        .await
        .map_err(|e| e.to_string())??;
    Ok(true)
}

/// Reads raw binary save bytes asynchronously (empty buffer when slot does not exist).
#[tauri::command]
async fn load_slot(app: AppHandle, slot: String) -> Result<Response, String> {
    let dir = save_dir(&app)?;
    let bytes = tauri::async_runtime::spawn_blocking(move || read_slot_file(&dir, &slot))
        .await
        .map_err(|e| e.to_string())??;
    Ok(Response::new(bytes))
}

/// Deletes a saved slot file asynchronously (no-op if already absent).
#[tauri::command]
async fn delete_slot(app: AppHandle, slot: String) -> Result<(), String> {
    let dir = save_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || remove_slot_file(&dir, &slot))
        .await
        .map_err(|e| e.to_string())?
}

fn main() {
    let context = tauri::generate_context!();
    shader_cache::clear_for_new_build(&context.config().identifier);
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            is_fullscreen,
            set_fullscreen,
            toggle_fullscreen,
            quit_app,
            set_cursor_grab,
            save_slot,
            load_slot,
            delete_slot,
            shared_file::send_file
        ])
        .run(context)
        .expect("failed to launch Bastion 3D Tauri desktop client");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_path_traversal_slots() {
        assert!(!valid_slot(""));
        assert!(!valid_slot("../escape"));
        assert!(!valid_slot("a/b"));
        assert!(valid_slot("slot0"));
        assert!(valid_slot("meta_3-x"));
    }

    #[test]
    fn atomic_roundtrip_and_delete() {
        let dir = std::env::temp_dir().join(format!("bastion3d-save-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        assert!(read_slot_file(&dir, "slot0").unwrap().is_empty());
        write_atomic(&dir, "slot0", b"B3DS\x02\x00\x00\x00{}").unwrap();
        assert_eq!(
            read_slot_file(&dir, "slot0").unwrap(),
            b"B3DS\x02\x00\x00\x00{}"
        );
        write_atomic(&dir, "slot0", b"B3DS-updated").unwrap();
        assert_eq!(read_slot_file(&dir, "slot0").unwrap(), b"B3DS-updated");
        remove_slot_file(&dir, "slot0").unwrap();
        assert!(read_slot_file(&dir, "slot0").unwrap().is_empty());
        let _ = fs::remove_dir_all(&dir);
    }
}
