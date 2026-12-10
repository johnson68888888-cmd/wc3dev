fn main() {
    println!("cargo:rerun-if-changed=web/index.html");
    tauri_build::build()
}
