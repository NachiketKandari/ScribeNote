mod audio;
mod hotkey;
mod keystore;
mod paste;

use std::sync::Mutex;
use tauri::State;

// Managed state wrapper
struct AudioStateWrapper(Mutex<audio::AudioState>);

// -- Audio commands --
#[tauri::command]
fn list_audio_devices() -> Result<Vec<audio::AudioDeviceInfo>, String> {
    audio::list_input_devices()
}

#[tauri::command]
fn start_recording(
    state: State<'_, AudioStateWrapper>,
    app: tauri::AppHandle,
    device_name: Option<String>,
    sample_rate: Option<u32>,
) -> Result<(), String> {
    let mut audio_state = state.0.lock().map_err(|e| e.to_string())?;
    audio::start_capture(app, &mut audio_state, device_name, sample_rate.unwrap_or(16000))
}

#[tauri::command]
fn stop_recording(state: State<'_, AudioStateWrapper>) -> Result<(), String> {
    let mut audio_state = state.0.lock().map_err(|e| e.to_string())?;
    audio::stop_capture(&mut audio_state)
}

// -- Keystore commands --
#[tauri::command]
fn store_api_key(key: String, value: String) -> Result<(), String> {
    keystore::store_secret(&key, &value)
}

#[tauri::command]
fn get_api_key(key: String) -> Result<Option<String>, String> {
    keystore::get_secret(&key)
}

#[tauri::command]
fn delete_api_key(key: String) -> Result<(), String> {
    keystore::delete_secret(&key)
}

// -- Paste command (needs spawn_blocking since enigo blocks) --
#[tauri::command]
async fn auto_paste() -> Result<(), String> {
    tokio::task::spawn_blocking(|| paste::simulate_paste())
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

// -- Hotkey commands --
#[tauri::command]
fn register_dictation_hotkey(app: tauri::AppHandle, shortcut: String) -> Result<(), String> {
    hotkey::register_hotkey(&app, &shortcut)
}

#[tauri::command]
fn unregister_all_hotkeys(app: tauri::AppHandle) -> Result<(), String> {
    hotkey::unregister_all(&app)
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(AudioStateWrapper(Mutex::new(audio::AudioState::new())))
        .invoke_handler(tauri::generate_handler![
            list_audio_devices,
            start_recording,
            stop_recording,
            store_api_key,
            get_api_key,
            delete_api_key,
            auto_paste,
            register_dictation_hotkey,
            unregister_all_hotkeys,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
