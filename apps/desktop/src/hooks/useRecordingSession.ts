import { useReducer, useRef, useCallback, useEffect } from "react";
import {
  DeepgramStreamClient,
  type TranscriptionSegment,
  type TranscriptionStatus,
  type DeepgramResult,
} from "@scribenote/core";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";

interface RecordingState {
  status: TranscriptionStatus;
  interimText: string;
  segments: TranscriptionSegment[];
  elapsedSeconds: number;
  errorMessage: string | null;
}

interface SessionCompleteData {
  text: string;
  segments: TranscriptionSegment[];
  durationMs: number;
}

interface UseRecordingSessionProps {
  apiKey: string;
  model?: string;
  language?: string;
  deviceName?: string;
  sampleRate?: number;
  autoPaste: boolean;
  onSessionComplete: (data: SessionCompleteData) => void;
}

type Action =
  | { type: "START" }
  | { type: "CONNECTED" }
  | { type: "TRANSCRIPT"; segment: TranscriptionSegment; interimText: string }
  | { type: "STOP" }
  | { type: "COMPLETE" }
  | { type: "ERROR"; message: string }
  | { type: "TICK" }
  | { type: "RESET" };

const initialState: RecordingState = {
  status: "idle",
  interimText: "",
  segments: [],
  elapsedSeconds: 0,
  errorMessage: null,
};

function reducer(state: RecordingState, action: Action): RecordingState {
  switch (action.type) {
    case "START":
      return { ...initialState, status: "connecting" };
    case "CONNECTED":
      return { ...state, status: "listening" };
    case "TRANSCRIPT":
      return {
        ...state,
        interimText: action.interimText,
        segments: action.segment.isFinal
          ? [...state.segments, action.segment]
          : state.segments,
      };
    case "STOP":
      return { ...state, status: "processing", interimText: "" };
    case "COMPLETE":
      return { ...initialState };
    case "ERROR":
      return { ...state, status: "error", errorMessage: action.message };
    case "TICK":
      return { ...state, elapsedSeconds: state.elapsedSeconds + 1 };
    case "RESET":
      return { ...initialState };
    default:
      return state;
  }
}

export function useRecordingSession({
  apiKey,
  model,
  language,
  deviceName,
  sampleRate = 16000,
  autoPaste,
  onSessionComplete,
}: UseRecordingSessionProps) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const clientRef = useRef<DeepgramStreamClient | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const unlistenRef = useRef<(() => void) | null>(null);
  const segmentsRef = useRef<TranscriptionSegment[]>([]);
  const startTimeRef = useRef<number>(0);

  // Keep segmentsRef in sync
  useEffect(() => {
    segmentsRef.current = state.segments;
  }, [state.segments]);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    unlistenRef.current?.();
    unlistenRef.current = null;
    clientRef.current?.disconnect();
    clientRef.current = null;
  }, []);

  const start = useCallback(async () => {
    if (!apiKey) {
      dispatch({ type: "ERROR", message: "No API key configured" });
      return;
    }

    dispatch({ type: "START" });
    segmentsRef.current = [];
    startTimeRef.current = Date.now();

    let segmentCounter = 0;

    const client = new DeepgramStreamClient(
      { apiKey, model, language, sampleRate, encoding: "linear16", channels: 1 },
      {
        onOpen: () => {
          dispatch({ type: "CONNECTED" });
          invoke("start_recording", { deviceName, sampleRate }).catch(
            (err: unknown) => {
              dispatch({ type: "ERROR", message: String(err) });
              cleanup();
            },
          );
        },
        onTranscript: (result: DeepgramResult, isFinal: boolean) => {
          const alt = result.channel?.alternatives?.[0];
          if (!alt) return;

          const segment: TranscriptionSegment = {
            id: `seg-${segmentCounter++}`,
            text: alt.transcript,
            words: alt.words || [],
            startTime: result.start || 0,
            endTime: (result.start || 0) + (result.duration || 0),
            isFinal,
          };

          dispatch({
            type: "TRANSCRIPT",
            segment,
            interimText: isFinal ? "" : alt.transcript,
          });
        },
        onError: (err: Error) => {
          dispatch({ type: "ERROR", message: err.message });
          cleanup();
        },
        onClose: () => {
          // Connection closed externally
        },
      },
    );

    clientRef.current = client;
    client.connect();

    // Set up audio chunk forwarding
    const unlisten = await listen<{ data: number[] }>("audio-chunk", (event) => {
      const bytes = new Uint8Array(event.payload.data);
      client.sendAudio(bytes.buffer);
    });
    unlistenRef.current = unlisten;

    // Elapsed timer
    timerRef.current = setInterval(() => {
      dispatch({ type: "TICK" });
    }, 1000);
  }, [apiKey, model, language, deviceName, sampleRate, cleanup]);

  const stop = useCallback(async () => {
    dispatch({ type: "STOP" });

    try {
      await invoke("stop_recording");
    } catch {
      // ignore stop errors
    }

    clientRef.current?.disconnect();
    clientRef.current = null;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    unlistenRef.current?.();
    unlistenRef.current = null;

    const segments = segmentsRef.current;
    const text = segments.map((s) => s.text).join(" ").trim();
    const durationMs = Date.now() - startTimeRef.current;

    if (text && autoPaste) {
      try {
        await writeText(text);
        await new Promise((r) => setTimeout(r, 50));
        await invoke("auto_paste");
      } catch {
        // paste failed silently
      }
    }

    dispatch({ type: "COMPLETE" });
    onSessionComplete({ text, segments, durationMs });
  }, [autoPaste, onSessionComplete]);

  const toggle = useCallback(() => {
    if (state.status === "idle" || state.status === "error") {
      start();
    } else if (state.status === "listening") {
      stop();
    }
  }, [state.status, start, stop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  return {
    ...state,
    start,
    stop,
    toggle,
  };
}
