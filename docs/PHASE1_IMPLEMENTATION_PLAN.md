# ScribeNote (WhisperFlow) - Phase 1 Implementation Plan

## Context

Building a cross-platform dictation tool that converts speech to text via Deepgram's API and injects it at the cursor. Phase 1 focuses on the **Desktop Engine & Local UI** using Tauri v2 (Rust + React), with the monorepo structured for future mobile expansion. The project directory is empty — this is a greenfield build.

## Architecture Overview

```
ScribeNote/
├── apps/
│   └── desktop/              # Tauri v2 app (React frontend + Rust backend)
│       ├── src/              # React + TypeScript (Vite)
│       │   ├── App.tsx
│       │   ├── main.tsx
│       │   ├── hooks/        # Tauri bridge, recording orchestration, DB
│       │   └── styles/
│       └── src-tauri/        # Rust backend
│           ├── Cargo.toml
│           ├── tauri.conf.json
│           ├── capabilities/
│           └── src/
│               ├── lib.rs       # Tauri command wiring
│               ├── main.rs
│               ├── audio.rs     # cpal mic capture → emits PCM chunks
│               ├── paste.rs     # enigo Cmd+V simulation
│               ├── keystore.rs  # keyring OS keychain
│               └── hotkey.rs    # global shortcut registration
├── packages/
│   ├── core/                 # Shared TS: types, Deepgram WS client, DB queries
│   │   └── src/
│   │       ├── types/        # Note, Settings, Transcription interfaces
│   │       ├── deepgram/     # WebSocket streaming client
│   │       └── db/           # SQLite schema + query functions
│   ├── ui/                   # Shared React components
│   │   └── src/components/   # PostItNote, PostItGrid, RecordingIndicator, Settings
│   ├── typescript-config/    # Shared tsconfig presets
│   └── eslint-config/        # Shared ESLint config
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

**Data flow:** Microphone → cpal (Rust) → Tauri event "audio-chunk" → React JS → Deepgram WebSocket → transcription JSON → UI + SQLite → clipboard + enigo paste

**Key decisions:**
- Deepgram WS lives in TypeScript (simpler than Rust WS + bridging back)
- API key stored in OS keychain via `keyring` crate (never in SQLite or cloud)
- Audio streams via Tauri events (continuous), not commands (request/response)
- Clipboard set via Tauri plugin, paste simulated via `enigo`

## Tech Stack

| Component | Technology | Version |
|---|---|---|
| Monorepo | Turborepo + pnpm | ^2.x / ^9.x |
| Desktop framework | Tauri v2 | ^2.x |
| Frontend | React + Vite + TailwindCSS | ^18.x / ^5.x / ^3.x |
| Audio capture | `cpal` (Rust) | 0.15 |
| Keystroke sim | `enigo` (Rust) | 0.6 |
| Secure storage | `keyring` (Rust) | 3.x |
| Global hotkey | `tauri-plugin-global-shortcut` | 2.x |
| Local DB | `tauri-plugin-sql` (SQLite) | 2.x |
| Clipboard | `tauri-plugin-clipboard-manager` | 2.x |
| STT | Deepgram WebSocket (raw, no SDK) | wss://api.deepgram.com/v1/listen |

---

## Execution Waves (Optimized for Parallel Agents)

### WAVE 0 — Monorepo Scaffolding (1 agent, serial, blocks everything)

**Creates all directories, config files, package.jsons, Cargo.toml, stub files.** After this wave, every Wave 1 agent can immediately start writing module code.

**Files to create (~30 files):**

Root configs:
- `package.json` — Turborepo root with `pnpm` packageManager
- `pnpm-workspace.yaml` — `apps/*` + `packages/*`
- `turbo.json` — build/dev/lint/type-check tasks
- `tsconfig.base.json` — ES2022, strict, bundler moduleResolution
- `.gitignore` — node_modules, dist, target, .turbo, *.db, .env

`packages/typescript-config/`:
- `package.json`, `base.json`, `react.json`

`packages/eslint-config/`:
- `package.json`, `index.js`

`packages/core/`:
- `package.json` (@scribenote/core), `tsconfig.json`, `src/index.ts`
- Empty dirs: `src/types/`, `src/deepgram/`, `src/db/`

`packages/ui/`:
- `package.json` (@scribenote/ui), `tsconfig.json`, `src/index.ts`
- Empty dir: `src/components/`

`apps/desktop/`:
- `package.json` (@scribenote/desktop with all deps)
- `index.html`, `vite.config.ts`, `tsconfig.json`
- `tailwind.config.js`, `postcss.config.js`
- `src/main.tsx` (stub), `src/App.tsx` (stub), `src/styles/globals.css`

`apps/desktop/src-tauri/`:
- `Cargo.toml` — tauri 2, all plugins, cpal, enigo, keyring, serde, tokio
- `build.rs`, `tauri.conf.json`, `capabilities/default.json`
- `src/main.rs`, `src/lib.rs` (plugin registration skeleton)
- `src/audio.rs`, `src/hotkey.rs`, `src/paste.rs`, `src/keystore.rs` (empty stubs)

`apps/mobile/`:
- `package.json` (placeholder only)

**Validation:** `pnpm install` + `cd apps/desktop/src-tauri && cargo check` + `pnpm build`

---

### WAVE 1 — Independent Modules (10 agents in parallel)

Each agent works on one isolated module. No agent depends on another within this wave.

#### W1-A: Core Type Definitions (S)
**Files:** `packages/core/src/types/{transcription,note,settings,index}.ts`
- `DeepgramWord`, `DeepgramResult`, `TranscriptionSegment`, `TranscriptionStatus`
- `Note`, `NoteColor`, `NoteCreateInput`, `NoteUpdateInput`, `NoteListFilter`
- `AppSettings`, `DEFAULT_SETTINGS`
- Barrel exports in `index.ts`, update `packages/core/src/index.ts`

#### W1-B: Deepgram WebSocket Client (M)
**Files:** `packages/core/src/deepgram/{types,client,index}.ts`
- `DeepgramStreamConfig` (apiKey, model, language, sampleRate, encoding, etc.)
- `DeepgramStreamClient` class with: `connect()`, `sendAudio(ArrayBuffer)`, `disconnect()`, `isConnected()`
- Builds URL: `wss://api.deepgram.com/v1/listen?token=...&model=...&...`
- KeepAlive every 8s, CloseStream on disconnect
- Event callbacks: onTranscript, onError, onOpen, onClose

#### W1-C: SQLite Schema & Queries (M)
**Files:** `packages/core/src/db/{schema,queries,index}.ts`
- Migration SQL: `notes` table (id, title, content, raw_segments, color, timestamps, duration_ms, word_count, is_pinned) + `settings` KV table + indexes
- `getTauriMigrations()` returning Tauri Migration objects
- CRUD functions: `createNote`, `getNoteById`, `listNotes`, `updateNote`, `deleteNote`, `searchNotes`
- Settings: `getSetting`, `setSetting`, `getAllSettings`
- Each takes a `db` param (tauri-plugin-sql Database instance)

#### W1-D: Rust Audio Capture — `audio.rs` (M)
**File:** `apps/desktop/src-tauri/src/audio.rs`
- `AudioState` struct (stream, is_recording, device_name)
- `AudioDeviceInfo` (serde Serialize for frontend)
- `AudioChunkEvent` (data bytes, sample_rate, channels)
- `list_input_devices()` → `Vec<AudioDeviceInfo>`
- `start_capture(app, state, device_name, sample_rate)` → streams PCM i16 LE via `app.emit("audio-chunk", ...)`
- `stop_capture(state)` → drops stream
- Uses `cpal` host, builds input stream, collects ~100ms chunks

#### W1-E: Rust Auto-Paste — `paste.rs` (S)
**File:** `apps/desktop/src-tauri/src/paste.rs`
- `simulate_paste()` → `Result<(), String>`
- Uses `enigo` to press Cmd+V (macOS) or Ctrl+V (Windows)
- 100ms delay before keystroke for focus settling
- `#[cfg(target_os = "macos")]` / `#[cfg(not(...))]` branches

#### W1-F: Rust Keystore — `keystore.rs` (S)
**File:** `apps/desktop/src-tauri/src/keystore.rs`
- Service name: `"com.scribenote.app"`
- `store_secret(key, value)`, `get_secret(key)` → `Option<String>`, `delete_secret(key)`
- Uses `keyring::Entry` with proper error handling (NoEntry → None)

#### W1-G: Rust Global Hotkey — `hotkey.rs` (S)
**File:** `apps/desktop/src-tauri/src/hotkey.rs`
- `HotkeyEvent` struct (shortcut string, state "pressed"/"released")
- `register_hotkey(app, modifiers, code)` → emits "hotkey-toggle" event on press
- `unregister_all(app)`
- `parse_modifiers(modifier_strings)` → `Modifiers` bitflags
- `parse_code(key_string)` → `Code` enum
- Uses `tauri_plugin_global_shortcut` with `ShortcutState::Pressed`

#### W1-H: PostItNote + PostItGrid Components (M)
**Files:** `packages/ui/src/components/{PostItNote,PostItGrid}.tsx`
- `PostItNote`: colored card with title, content preview, footer (word count, duration, time), action buttons (pin, copy, color, delete), slight rotation for post-it feel
- `PostItGrid`: responsive CSS grid (`auto-fill, minmax(280px, 1fr)`), pinned first, empty state
- TailwindCSS color map for 6 note colors
- All props typed locally (no dependency on core types)

#### W1-I: RecordingIndicator Component (S)
**File:** `packages/ui/src/components/RecordingIndicator.tsx`
- Large circular toggle button with status-based visuals (idle=grey mic, connecting=yellow pulse, listening=red pulse+waves, processing=spinner, error=red)
- Elapsed time display (mm:ss)
- Interim text display (italic, fading)
- Error message toast

#### W1-J: SettingsPanel Component (M)
**File:** `packages/ui/src/components/SettingsPanel.tsx`
- Side panel/modal with sections: API Config (key w/ mask, model, language), Audio (device dropdown), Hotkey (display + record), Behavior (auto-paste toggle, theme)
- All callbacks as props (no internal state management of backend)
- Update `packages/ui/src/index.ts` barrel exports for all 4 components

---

### WAVE 2 — Integration (5 agents in parallel)

Wires Wave 1 modules together into a working application.

#### W2-A: Tauri Command Layer — `lib.rs` (L)
**File:** `apps/desktop/src-tauri/src/lib.rs`
- `AudioStateWrapper(Mutex<AudioState>)` managed state
- Tauri commands wrapping each module: `list_audio_devices`, `start_recording`, `stop_recording`, `store_api_key`, `get_api_key`, `delete_api_key`, `auto_paste` (spawn_blocking), `register_dictation_hotkey`, `unregister_all_hotkeys`
- SQLite migrations from core schema
- Plugin registration: sql, clipboard, global-shortcut
- `generate_handler![...]` with all commands

#### W2-B: Frontend Tauri Bridge — TS hooks (M)
**Files:** `apps/desktop/src/hooks/{useTauriCommands,useAudioEvents,useHotkeyEvents,useDatabase}.ts`
- `useTauriCommands.ts`: typed `invoke()` wrappers for all Rust commands
- `useAudioEvents.ts`: `listen("audio-chunk")` → forwards PCM ArrayBuffer to callback
- `useHotkeyEvents.ts`: `listen("hotkey-toggle")` → calls onToggle
- `useDatabase.ts`: initializes `Database.load("sqlite:scribenote.db")`, wraps core query functions

#### W2-C: Recording State Machine (L)
**File:** `apps/desktop/src/hooks/useRecordingSession.ts`
- `useReducer` state machine: idle → connecting → listening → processing → idle
- `start()`: create DeepgramStreamClient → on open: invoke start_recording → forward audio chunks → accumulate transcription segments
- `stop()`: invoke stop_recording → disconnect Deepgram → auto-paste if enabled → call onSessionComplete callback
- `toggle()`: start or stop based on current status

#### W2-D: Main App Shell (L)
**Files:** `apps/desktop/src/{App,main}.tsx`
- Composes: PostItGrid, RecordingIndicator, SettingsPanel
- Loads API key from keystore on mount, notes from DB, registers hotkey
- Recording session → onSessionComplete saves note to DB
- Note actions: pin, delete, copy, color change
- Header, recording area, scrollable notes grid, settings overlay

#### W2-E: Auto-Paste Hook (S)
**File:** `apps/desktop/src/hooks/useAutoPaste.ts`
- `copyAndPaste(text)`: writeText to clipboard → 50ms delay → invoke auto_paste

---

### WAVE 3 — Polish & Build (2 agents, after Wave 2)

#### W3-A: E2E Integration Testing (M)
- Full recording flow verification
- Settings persistence (keychain + SQLite)
- Error handling (no API key, bad key, no mic, connection failure)

#### W3-B: Build Pipeline + CI + README (M)
- `.github/workflows/ci.yml` — lint, type-check, cargo check/clippy
- `.github/workflows/release.yml` — tauri-action for .dmg/.exe
- `README.md` with setup, dev, and build instructions

---

## Verification Plan

1. **Wave 0**: `pnpm install` succeeds, `cargo check` in src-tauri passes, `pnpm build` from root works
2. **Wave 1**: Each module compiles/type-checks independently; `cargo check` passes for Rust modules; `pnpm type-check` passes for TS packages
3. **Wave 2**: `pnpm tauri dev` launches the app window; recording flow works end-to-end with a real Deepgram API key; notes persist across app restarts; hotkey triggers recording globally
4. **Wave 3**: CI pipeline passes; `.dmg` builds on macOS; `.exe` builds on Windows (CI)
