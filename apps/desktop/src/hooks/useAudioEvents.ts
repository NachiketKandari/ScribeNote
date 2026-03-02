import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";

interface AudioChunkPayload {
  data: number[];
  sample_rate: number;
  channels: number;
}

export function useAudioEvents(
  onChunk:
    | ((data: number[], sampleRate: number, channels: number) => void)
    | null
) {
  useEffect(() => {
    if (!onChunk) return;

    let unlisten: (() => void) | undefined;

    listen<AudioChunkPayload>("audio-chunk", (event) => {
      onChunk(
        event.payload.data,
        event.payload.sample_rate,
        event.payload.channels
      );
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, [onChunk]);
}
