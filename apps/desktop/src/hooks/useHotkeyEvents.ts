import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";

interface HotkeyPayload {
  shortcut: string;
  state: string;
}

export function useHotkeyEvents(onToggle: (() => void) | null) {
  useEffect(() => {
    if (!onToggle) return;

    let unlisten: (() => void) | undefined;

    listen<HotkeyPayload>("hotkey-toggle", () => {
      onToggle();
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, [onToggle]);
}
