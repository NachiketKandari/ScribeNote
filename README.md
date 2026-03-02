# ScribeNote

<!-- ![CI](https://github.com/<owner>/ScribeNote/actions/workflows/ci.yml/badge.svg) -->

A cross-platform voice-to-text note-taking desktop app built with Tauri v2. Capture speech in real time via Deepgram, organize transcriptions as colorful post-it notes, and paste dictated text directly into any application with a global hotkey.

<!-- TODO: Add screenshot -->

## Features

- **Real-time voice transcription** -- streaming speech-to-text powered by Deepgram WebSocket API
- **Post-it note UI** -- colorful, pinnable notes displayed in a responsive grid
- **Global push-to-talk hotkey** -- start and stop dictation from anywhere on your desktop
- **Auto-paste** -- transcribed text is automatically copied to clipboard and pasted into the active app
- **Multiple audio devices** -- select from any connected microphone
- **Persistent storage** -- notes saved locally in SQLite
- **Secure API key storage** -- Deepgram key stored in OS keychain (macOS Keychain, Windows Credential Manager, Linux Secret Service)
- **Dark / light theme** -- follows system preference

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   React Frontend                     │
│          (Vite + TypeScript + Tailwind CSS)          │
└──────────────────────┬──────────────────────────────┘
                       │ Tauri IPC
┌──────────────────────▼──────────────────────────────┐
│                   Rust Backend                       │
│                    (Tauri v2)                         │
├──────────┬───────────┬───────────┬──────────────────┤
│  cpal    │  keyring  │  enigo    │ tauri-plugin-sql  │
│  Audio   │  Keychain │  Paste    │  SQLite           │
│  Capture │  Storage  │  Simulate │  Database         │
└──────────┴───────────┴───────────┴──────────────────┘
                       │
              Deepgram WebSocket API
            (streaming speech-to-text)
```

## Tech Stack

| Layer     | Technology                         |
|-----------|------------------------------------|
| Framework | Tauri v2 (Rust + Web)              |
| Frontend  | React 18, TypeScript 5.6, Vite 5.4 |
| Styling   | Tailwind CSS 3.4                   |
| Audio     | cpal 0.15                          |
| STT       | Deepgram WebSocket streaming API   |
| Database  | SQLite via tauri-plugin-sql        |
| Keychain  | keyring 3                          |
| Hotkeys   | tauri-plugin-global-shortcut       |
| Paste     | enigo 0.2                          |
| Clipboard | tauri-plugin-clipboard-manager     |
| Monorepo  | pnpm workspaces + Turborepo 2.3   |

## Prerequisites

- **Node.js** 20+
- **pnpm** 9+
- **Rust** stable toolchain (`rustup install stable`)
- **Xcode Command Line Tools** (macOS) -- `xcode-select --install`
- **Android SDK + NDK 27** (optional, for Android builds)

## Setup

### 1. Verify prerequisites

```bash
node --version   # need 20+
pnpm --version   # need 9+
rustc --version  # need stable
# macOS only:
xcode-select --install
```

### 2. Install dependencies

```bash
git clone https://github.com/<owner>/ScribeNote.git
cd ScribeNote
pnpm install
```

### 3. Get a Deepgram API key

Sign up at https://console.deepgram.com and create a free API key. You'll enter it in the app's Settings panel on first launch (it's stored securely in your OS keychain).

### 4. Run in development

```bash
cd apps/desktop
pnpm tauri dev
```

This compiles the Rust backend, starts the Vite dev server on `localhost:1420`, and opens the ScribeNote window with hot-reload.

## Build

### macOS (.dmg)

```bash
cd apps/desktop
pnpm tauri build
```

The `.dmg` is output to `src-tauri/target/release/bundle/dmg/`. Mount it and drag ScribeNote to Applications.

### Android (.apk)

Requires Android SDK, NDK 27, and JDK 17.

```bash
cd apps/desktop
pnpm tauri android init
pnpm tauri android build --apk
```

## Running Checks

```bash
# TypeScript type-check (from project root)
pnpm type-check

# Lint (from project root)
pnpm lint

# Rust compilation check
cd apps/desktop/src-tauri
cargo check

# Rust linting
cargo clippy -- -D warnings
```

## Testing the App

Once the app is running (`pnpm tauri dev` or from the built `.dmg`):

1. **Settings** -- Click the gear icon. Enter your Deepgram API key, select an audio input device, configure a global hotkey (e.g. `CmdOrCtrl+Shift+D`), and toggle auto-paste.
2. **Record** -- Click the large circular button to start dictation. Speak into your mic and watch the real-time transcription appear.
3. **Notes** -- When you stop recording, a post-it note is created with the full transcript. Notes persist across app restarts (SQLite).
4. **Global hotkey** -- Use your configured shortcut to toggle dictation from any app without switching windows.
5. **Auto-paste** -- With auto-paste enabled, the transcribed text is automatically copied and pasted into whatever app has focus.
6. **Note management** -- Pin notes to the top, change their color, copy text to clipboard, or delete them.

## Project Structure

```
ScribeNote/
├── apps/
│   └── desktop/              # Tauri v2 desktop application
│       ├── src/              # React frontend
│       │   ├── App.tsx
│       │   ├── hooks/        # useTauriCommands, useDatabase, useRecordingSession
│       │   └── main.tsx
│       └── src-tauri/        # Rust backend
│           └── src/
│               ├── lib.rs        # Tauri command layer
│               ├── audio.rs      # Audio capture (cpal)
│               ├── hotkey.rs     # Global hotkey registration
│               ├── keystore.rs   # OS keychain access
│               └── paste.rs      # Auto-paste (enigo)
├── packages/
│   ├── core/                 # Shared TypeScript library
│   │   └── src/
│   │       ├── types/        # Type definitions
│   │       ├── deepgram/     # WebSocket streaming client
│   │       └── db/           # SQLite schema & queries
│   ├── ui/                   # Shared React components
│   │   └── src/components/
│   │       ├── PostItNote.tsx
│   │       ├── PostItGrid.tsx
│   │       ├── RecordingIndicator.tsx
│   │       └── SettingsPanel.tsx
│   ├── typescript-config/    # Shared tsconfig
│   └── eslint-config/        # Shared ESLint config
├── package.json              # Turborepo root
├── pnpm-workspace.yaml
└── turbo.json
```

## Platform Support

| Platform | Status |
|----------|--------|
| macOS    | Supported |
| Windows  | Planned |
| Linux    | Planned |
| Android  | In progress |
| iOS      | Planned |

## CI/CD

GitHub Actions workflows live in `.github/workflows/`:

- **`ci.yml`** -- Runs on pushes and PRs to `main`. Lints and type-checks the TypeScript packages, then runs `cargo check` and `cargo clippy` on the Rust backend.
- **`release.yml`** -- Triggered by version tags (`v*`). Builds a macOS DMG via `tauri-action` and creates a draft GitHub Release. Also builds an Android APK and uploads it as a build artifact.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes
4. Open a pull request

Please run `pnpm lint` and `pnpm type-check` before submitting.

## License

MIT
