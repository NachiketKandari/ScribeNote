#[cfg(not(target_os = "android"))]
mod audio;
#[cfg(not(target_os = "android"))]
mod hotkey;
#[cfg(not(target_os = "android"))]
mod keystore;
#[cfg(not(target_os = "android"))]
mod paste;

#[cfg(not(target_os = "android"))]
use std::sync::Mutex;
#[cfg(not(target_os = "android"))]
use tauri::State;

// Managed state wrapper
#[cfg(not(target_os = "android"))]
struct AudioStateWrapper(Mutex<audio::AudioState>);

// ── Desktop audio commands ──────────────────────────────────────────

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn list_audio_devices() -> Result<Vec<audio::AudioDeviceInfo>, String> {
    audio::list_input_devices()
}

#[cfg(not(target_os = "android"))]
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

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn stop_recording(state: State<'_, AudioStateWrapper>) -> Result<(), String> {
    let mut audio_state = state.0.lock().map_err(|e| e.to_string())?;
    audio::stop_capture(&mut audio_state)
}

// ── Desktop keystore commands ───────────────────────────────────────

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn store_api_key(key: String, value: String) -> Result<(), String> {
    keystore::store_secret(&key, &value)
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn get_api_key(key: String) -> Result<Option<String>, String> {
    keystore::get_secret(&key)
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn delete_api_key(key: String) -> Result<(), String> {
    keystore::delete_secret(&key)
}

// ── Desktop paste command ───────────────────────────────────────────

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn auto_paste() -> Result<(), String> {
    tokio::task::spawn_blocking(|| paste::simulate_paste())
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

// ── Desktop hotkey commands ─────────────────────────────────────────

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn register_dictation_hotkey(app: tauri::AppHandle, shortcut: String) -> Result<(), String> {
    hotkey::register_hotkey(&app, &shortcut)
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
fn unregister_all_hotkeys(app: tauri::AppHandle) -> Result<(), String> {
    hotkey::unregister_all(&app)
}

// ── Android stub commands ───────────────────────────────────────────

#[cfg(target_os = "android")]
#[tauri::command]
fn list_audio_devices() -> Result<Vec<String>, String> {
    Err("Not supported on Android".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
fn start_recording(
    device_name: Option<String>,
    sample_rate: Option<u32>,
) -> Result<(), String> {
    Err("Not supported on Android".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
fn stop_recording() -> Result<(), String> {
    Err("Not supported on Android".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
fn store_api_key(key: String, value: String) -> Result<(), String> {
    Err("Not supported on Android".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
fn get_api_key(key: String) -> Result<Option<String>, String> {
    Err("Not supported on Android".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
fn delete_api_key(key: String) -> Result<(), String> {
    Err("Not supported on Android".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn auto_paste() -> Result<(), String> {
    Err("Not supported on Android".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
fn register_dictation_hotkey(app: tauri::AppHandle, shortcut: String) -> Result<(), String> {
    Err("Not supported on Android".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
fn unregister_all_hotkeys(app: tauri::AppHandle) -> Result<(), String> {
    Err("Not supported on Android".into())
}

// ── Application entry point ─────────────────────────────────────────

pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_clipboard_manager::init());

    #[cfg(not(target_os = "android"))]
    let builder = builder
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(AudioStateWrapper(Mutex::new(audio::AudioState::new())));

    builder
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
