# Fix All Bugs + Add Local Whisper Transcription

## Context

ScribeNote's macOS DMG builds successfully but the app is buggy in practice. Additionally, the user wants local transcription via `openai/whisper-large-v3-turbo` so the app works offline without Deepgram. This plan covers both: (1) fixing all identified bugs so the app actually works, and (2) adding Whisper as an alternative transcription provider.

Reference project: [Handy](https://github.com/cjpais/Handy) — a mature Tauri v2 + whisper.cpp desktop transcription app with VAD, push-to-talk, and Metal acceleration.

---

## Agent Structure (2 parallel agents + 1 integration pass)

### Agent A: Bug Fixer
### Agent B: Whisper Integrator
### Integration: Team lead merges shared files + wires App.tsx

---

## AGENT A: Bug Fixes

### A1. Fix listener race conditions — `useAudioEvents.ts` + `useHotkeyEvents.ts`

**Problem:** Both hooks use `.then()` on `listen()` instead of `await`. If the effect cleans up before the promise resolves, `unlisten` is undefined and the listener leaks.

**Fix:** Async IIFE with `cancelled` flag:
```typescript
useEffect(() => {
  let cancelled = false;
  let unlisten: (() => void) | undefined;
  (async () => {
    const fn = await listen<Payload>("event-name", handler);
    if (cancelled) { fn(); } else { unlisten = fn; }
  })();
  return () => { cancelled = true; unlisten?.(); };
}, [deps]);
```

**Files:** `apps/desktop/src/hooks/useAudioEvents.ts`, `apps/desktop/src/hooks/useHotkeyEvents.ts`

### A2. Fix `useRecordingSession` cleanup race condition

**Problem:** `start()` is async — if unmounted between `client.connect()` and `await listen()`, listeners and client leak.

**Fix:** Add `cancelledRef` checked after each await inside `start()`. Set it in `cleanup()`.

**File:** `apps/desktop/src/hooks/useRecordingSession.ts`

### A3. Fix hotkey re-registration gap

**Problem:** Effect cleanup calls `unregisterAllHotkeys()` without awaiting, then immediately registers new one → both active briefly.

**Fix:** Async IIFE: `await unregisterAll()` → check cancelled → `await register()`.

**File:** `apps/desktop/src/App.tsx`

### A4. Add React ErrorBoundary

**Problem:** Any render error crashes the entire app with white screen.

**Fix:** Create `ErrorBoundary` class component wrapping `<App />` in `main.tsx`.

**Files:** `apps/desktop/src/components/ErrorBoundary.tsx` (NEW), `apps/desktop/src/main.tsx`

### A5. Add Deepgram WebSocket reconnection

**Problem:** Network drops cause silent recording failure.

**Fix:** Add `isDisconnecting` flag + reconnect on unexpected close (max 3 attempts, exponential backoff). Reset attempts on successful open. Surface errors to `onError` callback.

**File:** `packages/core/src/deepgram/client.ts`

### A6. Handle unplugged audio device gracefully

**Problem:** Selected device unplugged → hard error, no recovery.

**Fix:** Fall back to default input device when named device not found. Log warning.

**File:** `apps/desktop/src-tauri/src/audio.rs`

---

## AGENT B: Local Whisper Transcription

### B1. Add Rust dependencies

**File:** `apps/desktop/src-tauri/Cargo.toml`

Add under `[target.'cfg(not(target_os = "android"))'.dependencies]`:
```toml
whisper-rs = { version = "0.15", features = ["metal"] }
hf-hub = { version = "0.5", features = ["tokio"] }
```

- `metal` feature → GPU acceleration on Apple Silicon
- `hf-hub` → download pre-converted GGML model from HuggingFace with caching

### B2. Create `whisper.rs` module

**File:** `apps/desktop/src-tauri/src/whisper.rs` (NEW)

Key components:
- `WhisperState { ctx: Option<WhisperContext>, audio_buffer: Vec<i16>, is_buffering: bool }`
- `download_model(app) → PathBuf` — uses `hf-hub` tokio API to download `ggml-large-v3-turbo-q5_0.bin` (~574MB) from `ggerganov/whisper.cpp` repo. Cached in `~/.cache/huggingface/`.
- `load_model(state, path)` — loads GGML model into `WhisperContext` with default params
- `start_buffering(state)` — clears buffer, sets `is_buffering = true`
- `append_audio(state, samples: &[i16])` — pushes samples into buffer
- `transcribe(state, language) → String` — converts i16→f32 (`/ 32768.0`), runs `FullParams` with `Greedy { best_of: 1 }`, iterates segments, returns joined text

### B3. Add Tauri commands + wire audio buffer

**File:** `apps/desktop/src-tauri/src/lib.rs`

New commands (all `#[cfg(not(target_os = "android"))]`):
- `download_whisper_model(app) → String` (async)
- `load_whisper_model(state, model_path)`
- `whisper_is_model_loaded(state) → bool`
- `whisper_start_buffering(state)`
- `whisper_transcribe(state, language) → String`

Add `WhisperStateWrapper(Mutex<whisper::WhisperState>)` as managed state.

**File:** `apps/desktop/src-tauri/src/audio.rs`

Modify `start_capture` to accept optional `whisper_buffer: Option<Arc<Mutex<Vec<i16>>>>`. In the cpal callback, if buffer is `Some`, push raw i16 samples into it alongside emitting events.

Modify `start_recording` command to accept `use_whisper: Option<bool>` param. When true, pass the whisper state's buffer into `start_capture`.

### B4. Update TypeScript types

**File:** `packages/core/src/types/settings.ts`

```typescript
export type TranscriptionProvider = 'deepgram' | 'whisper';

// Add to AppSettings:
transcriptionProvider: TranscriptionProvider;  // default: 'deepgram'
whisperLanguage: string;                       // default: 'en'
whisperModelStatus: 'not_downloaded' | 'downloading' | 'ready';
```

**File:** `packages/core/src/types/transcription.ts`

Add `'transcribing'` to `TranscriptionStatus` union (for post-recording Whisper processing phase).

### B5. Add Whisper command wrappers

**File:** `apps/desktop/src/hooks/useTauriCommands.ts`

Add: `downloadWhisperModel`, `loadWhisperModel`, `whisperIsModelLoaded`, `whisperStartBuffering`, `whisperTranscribe`. Update `startRecording` to accept `useWhisper?: boolean`.

### B6. Extend `useRecordingSession` for dual-provider support

**File:** `apps/desktop/src/hooks/useRecordingSession.ts`

Add `provider: TranscriptionProvider` to props. When `provider === 'whisper'`:
- `start()`: call `whisper_start_buffering` → `start_recording(useWhisper: true)` → start timer. No WebSocket needed.
- `stop()`: call `stop_recording` → dispatch `TRANSCRIBING` → call `whisper_transcribe` → on success create segment + auto-paste → dispatch `COMPLETE`
- No interim text (Whisper is batch-only)
- Add `TRANSCRIBING` action to reducer

### B7. Update UI components

**File:** `packages/ui/src/components/SettingsPanel.tsx`

Add "Transcription Provider" toggle (Deepgram / Whisper buttons). When Whisper selected:
- Show model download button if `whisperModelStatus === 'not_downloaded'`
- Show progress bar if `downloading`
- Show "Model ready" if `ready`
- Show whisper language selector
- Hide Deepgram-specific fields (API key, model)

**File:** `packages/ui/src/components/RecordingIndicator.tsx`

Handle `'transcribing'` status: purple background with spinner + "Transcribing..." label.

---

## INTEGRATION (team lead, after both agents complete)

### C1. Wire provider in App.tsx

- Add state for `whisperDownloadProgress`
- Add `handleDownloadWhisperModel` callback (calls `downloadWhisperModel` → `loadWhisperModel` → save to DB)
- On startup, if `whisperModelStatus === 'ready'`, reload model from saved path
- Pass `provider` to `useRecordingSession`
- Pass all whisper props to `SettingsPanel`
- Disable record button when whisper selected but model not loaded

### C2. Merge shared files

Both agents touch `audio.rs` and `useRecordingSession.ts`. Agent A commits first, Agent B rebases.

---

## File Ownership

| File | Agent A | Agent B | Lead |
|------|---------|---------|------|
| `hooks/useAudioEvents.ts` | A1 | | |
| `hooks/useHotkeyEvents.ts` | A1 | | |
| `hooks/useRecordingSession.ts` | A2 | B6 | merge |
| `App.tsx` | A3 | | C1 |
| `components/ErrorBoundary.tsx` | A4 (new) | | |
| `main.tsx` | A4 | | |
| `deepgram/client.ts` | A5 | | |
| `src-tauri/src/audio.rs` | A6 | B3 | merge |
| `Cargo.toml` | | B1 | |
| `src-tauri/src/whisper.rs` | | B2 (new) | |
| `src-tauri/src/lib.rs` | | B3 | |
| `types/settings.ts` | | B4 | |
| `types/transcription.ts` | | B4 | |
| `hooks/useTauriCommands.ts` | | B5 | |
| `SettingsPanel.tsx` | | B7 | |
| `RecordingIndicator.tsx` | | B7 | |

---

## Verification

1. `cargo check` passes
2. `pnpm type-check` passes
3. `pnpm tauri build` produces working DMG
4. **Bug fixes verified:** rapid start/stop no listener leaks, unplugged device falls back, network drop shows error, error boundary catches render crashes
5. **Whisper verified:** select Whisper in settings → download model → record → see "Transcribing..." → note created with text
6. **Deepgram still works:** switch back to Deepgram → record → real-time interim text → note created
7. **Persistence:** restart app → provider choice and model status preserved
