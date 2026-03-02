// Global hotkey module — Wave 1-G
// Registers global shortcuts via tauri-plugin-global-shortcut

use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri::Emitter;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct HotkeyEvent {
    pub shortcut: String,
    pub state: String,
}

pub fn register_hotkey(app: &AppHandle, shortcut_str: &str) -> Result<(), String> {
    let shortcut_string = shortcut_str.to_string();
    let app_clone = app.clone();

    app.global_shortcut()
        .on_shortcut(shortcut_str, move |_app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                let hotkey_event = HotkeyEvent {
                    shortcut: shortcut_string.clone(),
                    state: "pressed".to_string(),
                };
                let _ = app_clone.emit("hotkey-toggle", &hotkey_event);
            }
        })
        .map_err(|e| format!("Failed to register hotkey: {}", e))
}

pub fn unregister_all(app: &AppHandle) -> Result<(), String> {
    app.global_shortcut()
        .unregister_all()
        .map_err(|e| format!("Failed to unregister hotkeys: {}", e))
}
