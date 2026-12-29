#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod catalogue;
mod install;
mod process;
mod restore;

use tauri::async_runtime::spawn_blocking;
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
fn open_link(app: tauri::AppHandle, id: String, kind: catalogue::LinkKind) -> Result<(), String> {
    let url = catalogue::link(&id, kind)?;
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn installed_apps() -> Result<Vec<String>, String> {
    spawn_blocking(install::installed).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn install_app(id: String) -> Result<install::InstallResult, String> {
    spawn_blocking(move || install::install(&id)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn create_restore_point() -> Result<restore::RestoreResult, String> {
    spawn_blocking(restore::create).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn open_system_protection() -> Result<(), String> {
    restore::open_settings()
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            open_link,
            installed_apps,
            install_app,
            create_restore_point,
            open_system_protection
        ])
        .run(tauri::generate_context!())
        .expect("failed to start ReStyleR");
}
