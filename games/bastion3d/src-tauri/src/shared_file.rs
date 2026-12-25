//! Hands a file of the exe to the page in memory both processes map. The page's own fetch goes through WebView2's
//! stream of a custom-protocol response, 86 MB/s whatever the number of requests: 4 s for a match's 350 MB of models.
use std::sync::mpsc::channel;
use tauri::webview::PlatformWebview;
use tauri::{AppHandle, Webview};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2Environment12, ICoreWebView2_17, COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_ONLY,
};
use windows_core::{Interface, Result as WinResult, HSTRING};

/// Copies `bytes` into shared memory and posts it to the page with `note` (JSON). WebView2 may only be called on the
/// window's thread.
fn post(view: &PlatformWebview, bytes: &[u8], note: &str) -> WinResult<()> {
    // SAFETY: the buffer is as long as `bytes`, and the page has it only once it is posted
    unsafe {
        let env: ICoreWebView2Environment12 = view.environment().cast()?;
        let page: ICoreWebView2_17 = view.controller().CoreWebView2()?.cast()?;
        let shared = env.CreateSharedBuffer(bytes.len() as u64)?;
        let mut to = std::ptr::null_mut();
        shared.Buffer(&mut to)?;
        std::ptr::copy_nonoverlapping(bytes.as_ptr(), to, bytes.len());
        page.PostSharedBufferToScript(
            &shared,
            COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_ONLY,
            &HSTRING::from(note),
        )?;
        // this side's view of it; the page's stays until it calls releaseBuffer
        shared.Close()
    }
}

/// Sends the file at `path` (as in its URL) as a `sharedbufferreceived` event whose data is `id`
/// (page side: render/shell-files.ts).
#[tauri::command]
pub async fn send_file(
    app: AppHandle,
    webview: Webview,
    id: u32,
    path: String,
) -> Result<(), String> {
    let file = app
        .asset_resolver()
        .get(path.clone())
        .ok_or_else(|| format!("no file {path}"))?;
    let (done, sent) = channel();
    webview
        .with_webview(move |view| {
            let _ = done.send(post(&view, &file.bytes, &id.to_string()));
        })
        .map_err(|e| e.to_string())?;
    sent.recv()
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}
