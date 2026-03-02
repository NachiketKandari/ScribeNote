// Audio capture module — Wave 1-D
// Uses cpal for microphone capture, emits PCM chunks via Tauri events

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use serde::Serialize;
use std::sync::{Arc, Mutex};
use tauri::AppHandle;
use tauri::Emitter;

#[derive(Serialize, Clone, Debug)]
pub struct AudioDeviceInfo {
    pub name: String,
    pub is_default: bool,
}

#[derive(Serialize, Clone, Debug)]
pub struct AudioChunkEvent {
    pub data: Vec<u8>,
    pub sample_rate: u32,
    pub channels: u16,
}

pub struct AudioState {
    stream: Option<cpal::Stream>,
    pub is_recording: bool,
    pub device_name: Option<String>,
}

// cpal::Stream is !Send on some platforms, but we need AudioState in Tauri managed state.
// Safety: we only access AudioState behind a Mutex from the main thread context.
unsafe impl Send for AudioState {}

impl AudioState {
    pub fn new() -> Self {
        Self {
            stream: None,
            is_recording: false,
            device_name: None,
        }
    }
}

pub fn list_input_devices() -> Result<Vec<AudioDeviceInfo>, String> {
    let host = cpal::default_host();
    let default_device_name = host
        .default_input_device()
        .and_then(|d| d.name().ok());

    let devices = host
        .input_devices()
        .map_err(|e| format!("Failed to enumerate input devices: {}", e))?;

    let mut result = Vec::new();
    for device in devices {
        if let Ok(name) = device.name() {
            let is_default = default_device_name
                .as_ref()
                .map_or(false, |d| d == &name);
            result.push(AudioDeviceInfo { name, is_default });
        }
    }
    Ok(result)
}

pub fn start_capture(
    app: AppHandle,
    state: &mut AudioState,
    device_name: Option<String>,
    sample_rate: u32,
) -> Result<(), String> {
    if state.is_recording {
        return Err("Already recording".into());
    }

    let host = cpal::default_host();

    let device = if let Some(ref name) = device_name {
        host.input_devices()
            .map_err(|e| format!("Failed to enumerate devices: {}", e))?
            .find(|d| d.name().ok().as_ref() == Some(name))
            .ok_or_else(|| format!("Device '{}' not found", name))?
    } else {
        host.default_input_device()
            .ok_or("No default input device")?
    };

    let config = cpal::StreamConfig {
        channels: 1,
        sample_rate: cpal::SampleRate(sample_rate),
        buffer_size: cpal::BufferSize::Default,
    };

    // Collect ~100ms of audio before emitting
    let chunk_size = (sample_rate / 10) as usize;
    let buffer: Arc<Mutex<Vec<i16>>> = Arc::new(Mutex::new(Vec::with_capacity(chunk_size)));
    let buffer_clone = buffer.clone();
    let app_clone = app.clone();
    let channels = config.channels;

    let stream = device
        .build_input_stream(
            &config,
            move |data: &[i16], _: &cpal::InputCallbackInfo| {
                let mut buf = buffer_clone.lock().unwrap();
                buf.extend_from_slice(data);

                if buf.len() >= chunk_size {
                    // Convert i16 samples to bytes (little-endian)
                    let bytes: Vec<u8> = buf.iter().flat_map(|s| s.to_le_bytes()).collect();

                    let event = AudioChunkEvent {
                        data: bytes,
                        sample_rate,
                        channels,
                    };

                    let _ = app_clone.emit("audio-chunk", &event);
                    buf.clear();
                }
            },
            move |err| {
                eprintln!("Audio stream error: {}", err);
            },
            None,
        )
        .map_err(|e| format!("Failed to build input stream: {}", e))?;

    stream
        .play()
        .map_err(|e| format!("Failed to start stream: {}", e))?;

    state.stream = Some(stream);
    state.is_recording = true;
    state.device_name = device_name;

    Ok(())
}

pub fn stop_capture(state: &mut AudioState) -> Result<(), String> {
    // Dropping the stream stops it
    state.stream = None;
    state.is_recording = false;
    state.device_name = None;
    Ok(())
}
