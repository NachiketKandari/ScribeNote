import { invoke } from "@tauri-apps/api/core";

interface AudioDeviceInfo {
  name: string;
  is_default: boolean;
}

export function useTauriCommands() {
  return {
    listAudioDevices: () => invoke<AudioDeviceInfo[]>("list_audio_devices"),
    startRecording: (deviceName?: string, sampleRate?: number) =>
      invoke<void>("start_recording", { deviceName, sampleRate }),
    stopRecording: () => invoke<void>("stop_recording"),
    storeApiKey: (value: string) =>
      invoke<void>("store_api_key", { key: "deepgram_api_key", value }),
    getApiKey: () =>
      invoke<string | null>("get_api_key", { key: "deepgram_api_key" }),
    deleteApiKey: () =>
      invoke<void>("delete_api_key", { key: "deepgram_api_key" }),
    autoPaste: () => invoke<void>("auto_paste"),
    registerDictationHotkey: (shortcut: string) =>
      invoke<void>("register_dictation_hotkey", { shortcut }),
    unregisterAllHotkeys: () => invoke<void>("unregister_all_hotkeys"),
  };
}
