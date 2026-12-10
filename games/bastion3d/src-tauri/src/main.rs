#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Request dedicated GPU & WebGPU before WebView2 initializes its GPU process.
    let extra = "--force_high_performance_gpu --enable-unsafe-webgpu";
    match std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS") {
        Ok(prev) if !prev.trim().is_empty() => {
            std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", format!("{prev} {extra}"));
        }
        _ => {
            std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", extra);
        }
    }

    bastion3d_desktop_lib::run();
}
