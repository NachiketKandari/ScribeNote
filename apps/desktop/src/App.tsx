import { useState, useEffect, useCallback } from "react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { PostItGrid, RecordingIndicator, SettingsPanel } from "@scribenote/ui";
import type {
  Note,
  NoteColor,
  NoteCreateInput,
  TranscriptionSegment,
} from "@scribenote/core";
import { DEFAULT_SETTINGS } from "@scribenote/core";
import type { AppSettings } from "@scribenote/core";
import { useTauriCommands } from "./hooks/useTauriCommands";
import { useDatabase } from "./hooks/useDatabase";
import { useRecordingSession } from "./hooks/useRecordingSession";
import { useHotkeyEvents } from "./hooks/useHotkeyEvents";

const NOTE_COLORS: NoteColor[] = [
  "yellow",
  "blue",
  "green",
  "pink",
  "purple",
  "orange",
];

function pickRandomColor(): NoteColor {
  return NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];
}

function generateTitle(text: string): string {
  const words = text.split(/\s+/).slice(0, 6).join(" ");
  return words.length > 40 ? words.slice(0, 40) + "..." : words || "Untitled";
}

function App() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS });
  const [apiKey, setApiKey] = useState("");
  const [devices, setDevices] = useState<string[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const commands = useTauriCommands();
  const database = useDatabase();

  // Load initial data when database is ready
  useEffect(() => {
    if (!database.db) return;

    const load = async () => {
      // Load API key from secure store
      try {
        const key = await commands.getApiKey();
        if (key) setApiKey(key);
      } catch {
        // No stored key
      }

      // Load notes
      try {
        const noteList = await database.listNotes();
        setNotes(noteList);
      } catch {
        // DB not ready yet
      }

      // Load settings
      try {
        const stored: Record<string, string> = await database.getAllSettings();
        setSettings((prev) => ({
          ...prev,
          deepgramModel: stored["deepgramModel"] ?? prev.deepgramModel,
          deepgramLanguage: stored["deepgramLanguage"] ?? prev.deepgramLanguage,
          selectedAudioDevice:
            stored["selectedAudioDevice"] ?? prev.selectedAudioDevice,
          hotkey: stored["hotkey"] ?? prev.hotkey,
          autoPaste:
            stored["autoPaste"] !== undefined
              ? stored["autoPaste"] === "true"
              : prev.autoPaste,
          theme:
            stored["theme"] === "dark" || stored["theme"] === "light"
              ? stored["theme"]
              : prev.theme,
        }));
      } catch {
        // Use defaults
      }

      // Load audio devices
      try {
        const deviceList = await commands.listAudioDevices();
        setDevices(deviceList.map((d) => d.name));
      } catch {
        // No devices
      }
    };

    load();
  }, [database.db]);

  // Recording session
  const onSessionComplete = useCallback(
    async (data: {
      text: string;
      segments: TranscriptionSegment[];
      durationMs: number;
    }) => {
      if (!data.text.trim()) return;

      try {
        const input: NoteCreateInput = {
          title: generateTitle(data.text),
          content: data.text,
          rawSegments: data.segments,
          color: pickRandomColor(),
          durationMs: data.durationMs,
          wordCount: data.text.split(/\s+/).filter(Boolean).length,
        };
        await database.createNote(input);
        const refreshed = await database.listNotes();
        setNotes(refreshed);
      } catch (err) {
        console.error("Failed to save note:", err);
      }
    },
    [database.createNote, database.listNotes],
  );

  const recording = useRecordingSession({
    apiKey,
    model: settings.deepgramModel,
    language: settings.deepgramLanguage,
    deviceName: settings.selectedAudioDevice || undefined,
    autoPaste: settings.autoPaste,
    onSessionComplete,
  });

  // Hotkey events
  useHotkeyEvents(recording.toggle);

  // Register global hotkey when settings change
  useEffect(() => {
    if (settings.hotkey) {
      commands.registerDictationHotkey(settings.hotkey).catch(console.error);
    }
    return () => {
      commands.unregisterAllHotkeys().catch(() => {});
    };
  }, [settings.hotkey]);

  // Note actions
  const handlePin = useCallback(
    async (id: string) => {
      const note = notes.find((n) => n.id === id);
      if (!note) return;
      try {
        await database.updateNote(id, { isPinned: !note.isPinned });
        const refreshed = await database.listNotes();
        setNotes(refreshed);
      } catch (err) {
        console.error("Failed to pin note:", err);
      }
    },
    [notes, database.updateNote, database.listNotes],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        await database.deleteNote(id);
        setNotes((prev) => prev.filter((n) => n.id !== id));
      } catch (err) {
        console.error("Failed to delete note:", err);
      }
    },
    [database.deleteNote],
  );

  const handleCopy = useCallback(async (_id: string, content: string) => {
    try {
      await writeText(content);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  }, []);

  const handleColorChange = useCallback(
    async (id: string, color: string) => {
      try {
        await database.updateNote(id, { color: color as NoteColor });
        setNotes((prev) =>
          prev.map((n) => (n.id === id ? { ...n, color: color as NoteColor } : n)),
        );
      } catch (err) {
        console.error("Failed to change color:", err);
      }
    },
    [database.updateNote],
  );

  // Settings handlers
  const handleApiKeyChange = useCallback(
    async (key: string) => {
      setApiKey(key);
      try {
        if (key) {
          await commands.storeApiKey(key);
        } else {
          await commands.deleteApiKey();
        }
      } catch (err) {
        console.error("Failed to store API key:", err);
      }
    },
    [commands],
  );

  const handleModelChange = useCallback(
    async (model: string) => {
      setSettings((prev) => ({ ...prev, deepgramModel: model }));
      try {
        await database.setSetting("deepgramModel", model);
      } catch (err) {
        console.error("Failed to save model setting:", err);
      }
    },
    [database.setSetting],
  );

  const handleLanguageChange = useCallback(
    async (language: string) => {
      setSettings((prev) => ({ ...prev, deepgramLanguage: language }));
      try {
        await database.setSetting("deepgramLanguage", language);
      } catch (err) {
        console.error("Failed to save language setting:", err);
      }
    },
    [database.setSetting],
  );

  const handleDeviceChange = useCallback(
    async (device: string) => {
      setSettings((prev) => ({ ...prev, selectedAudioDevice: device }));
      try {
        await database.setSetting("selectedAudioDevice", device);
      } catch (err) {
        console.error("Failed to save device setting:", err);
      }
    },
    [database.setSetting],
  );

  const handleHotkeyChange = useCallback(
    async (hotkey: string) => {
      setSettings((prev) => ({ ...prev, hotkey }));
      try {
        await database.setSetting("hotkey", hotkey);
      } catch (err) {
        console.error("Failed to save hotkey setting:", err);
      }
    },
    [database.setSetting],
  );

  const handleAutoPasteChange = useCallback(
    async (enabled: boolean) => {
      setSettings((prev) => ({ ...prev, autoPaste: enabled }));
      try {
        await database.setSetting("autoPaste", String(enabled));
      } catch (err) {
        console.error("Failed to save auto-paste setting:", err);
      }
    },
    [database.setSetting],
  );

  const handleThemeChange = useCallback(
    async (theme: "light" | "dark") => {
      setSettings((prev) => ({ ...prev, theme }));
      try {
        await database.setSetting("theme", theme);
      } catch (err) {
        console.error("Failed to save theme setting:", err);
      }
    },
    [database.setSetting],
  );

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-white shadow-sm">
        <h1 className="text-xl font-bold text-gray-800">ScribeNote</h1>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
          aria-label="Open settings"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-5 h-5"
          >
            <path
              fillRule="evenodd"
              d="M7.84 1.804A1 1 0 018.82 1h2.36a1 1 0 01.98.804l.331 1.652a6.993 6.993 0 011.929 1.115l1.598-.54a1 1 0 011.186.447l1.18 2.044a1 1 0 01-.205 1.251l-1.267 1.113a7.047 7.047 0 010 2.228l1.267 1.113a1 1 0 01.206 1.25l-1.18 2.045a1 1 0 01-1.187.447l-1.598-.54a6.993 6.993 0 01-1.929 1.115l-.33 1.652a1 1 0 01-.98.804H8.82a1 1 0 01-.98-.804l-.331-1.652a6.993 6.993 0 01-1.929-1.115l-1.598.54a1 1 0 01-1.186-.447l-1.18-2.044a1 1 0 01.205-1.251l1.267-1.114a7.05 7.05 0 010-2.227L1.821 7.773a1 1 0 01-.206-1.25l1.18-2.045a1 1 0 011.187-.447l1.598.54A6.992 6.992 0 017.51 3.456l.33-1.652zM10 13a3 3 0 100-6 3 3 0 000 6z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </header>

      {/* Recording area */}
      <div className="flex flex-col items-center py-8">
        <RecordingIndicator
          status={recording.status}
          elapsedSeconds={recording.elapsedSeconds}
          interimText={recording.interimText}
          errorMessage={recording.errorMessage}
          onToggle={recording.toggle}
        />
      </div>

      {/* Notes grid */}
      <div className="flex-1 px-6 pb-6">
        <PostItGrid
          notes={notes.map((n) => ({
            id: n.id,
            title: n.title,
            content: n.content,
            color: n.color,
            wordCount: n.wordCount,
            durationMs: n.durationMs,
            createdAt: n.createdAt,
            isPinned: n.isPinned,
            onPin: handlePin,
            onCopy: handleCopy,
            onColorChange: handleColorChange,
            onDelete: handleDelete,
          }))}
          onPin={handlePin}
          onCopy={handleCopy}
          onColorChange={handleColorChange}
          onDelete={handleDelete}
        />
      </div>

      {/* Settings panel */}
      <SettingsPanel
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiKey={apiKey}
        model={settings.deepgramModel}
        language={settings.deepgramLanguage}
        selectedDevice={settings.selectedAudioDevice}
        availableDevices={devices}
        hotkey={settings.hotkey}
        autoPaste={settings.autoPaste}
        theme={settings.theme}
        onApiKeyChange={handleApiKeyChange}
        onModelChange={handleModelChange}
        onLanguageChange={handleLanguageChange}
        onDeviceChange={handleDeviceChange}
        onHotkeyChange={handleHotkeyChange}
        onAutoPasteChange={handleAutoPasteChange}
        onThemeChange={handleThemeChange}
      />
    </div>
  );
}

export default App;
