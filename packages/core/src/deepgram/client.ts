/* eslint-disable no-var */
import type { DeepgramResult } from "../types/transcription";
import type { DeepgramStreamConfig, DeepgramStreamCallbacks } from "./types";

// Minimal ambient declarations for globals available in both browser and Node 18+.
// The core package intentionally avoids pulling in the full DOM lib.
declare function setInterval(cb: () => void, ms: number): number;
declare function clearInterval(id: number): void;

declare class URLSearchParams {
  constructor(init: Record<string, string>);
  toString(): string;
}

interface MinimalWS {
  readonly readyState: number;
  send(data: string | ArrayBuffer): void;
  close(code?: number, reason?: string): void;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: string }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onclose: ((ev: { code: number; reason: string }) => void) | null;
}

interface MinimalWSConstructor {
  new (url: string): MinimalWS;
  readonly OPEN: number;
}

declare var WebSocket: MinimalWSConstructor | undefined;

const DEFAULTS = {
  model: "nova-2",
  language: "en",
  sampleRate: 16_000,
  encoding: "linear16",
  channels: 1,
  punctuate: true,
  interimResults: true,
  utteranceEndMs: 1000,
  vadEvents: true,
  smartFormat: true,
} as const;

const KEEPALIVE_INTERVAL_MS = 8_000;

export class DeepgramStreamClient {
  private ws: MinimalWS | null = null;
  private keepAliveInterval: number | null = null;
  private config: Required<DeepgramStreamConfig>;
  private callbacks: DeepgramStreamCallbacks;

  constructor(
    config: DeepgramStreamConfig,
    callbacks: DeepgramStreamCallbacks = {},
  ) {
    this.config = { ...DEFAULTS, ...config } as Required<DeepgramStreamConfig>;
    this.callbacks = callbacks;
  }

  connect(): void {
    if (typeof WebSocket === "undefined") {
      this.callbacks.onError?.(
        new Error("WebSocket is not available in this environment"),
      );
      return;
    }

    const c = this.config;
    const params = new URLSearchParams({
      model: c.model,
      language: c.language,
      sample_rate: String(c.sampleRate),
      encoding: c.encoding,
      channels: String(c.channels),
      punctuate: String(c.punctuate),
      interim_results: String(c.interimResults),
      utterance_end_ms: String(c.utteranceEndMs),
      vad_events: String(c.vadEvents),
      smart_format: String(c.smartFormat),
      token: c.apiKey,
    });

    const url = `wss://api.deepgram.com/v1/listen?${params.toString()}`;
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.startKeepAlive();
      this.callbacks.onOpen?.();
    };

    this.ws.onmessage = (ev) => {
      try {
        const data: { type?: string; channel?: unknown } = JSON.parse(
          ev.data as string,
        );

        if (data.type === "Results" && data.channel) {
          const result = data as unknown as DeepgramResult;
          const isFinal = result.is_final ?? false;
          this.callbacks.onTranscript?.(result, isFinal);
        }
      } catch {
        // ignore malformed messages
      }
    };

    this.ws.onerror = () => {
      this.callbacks.onError?.(new Error("Deepgram WebSocket error"));
    };

    this.ws.onclose = (ev) => {
      this.stopKeepAlive();
      this.callbacks.onClose?.(ev.code, ev.reason);
    };
  }

  sendAudio(data: ArrayBuffer): void {
    if (this.isConnected()) {
      this.ws!.send(data);
    }
  }

  disconnect(): void {
    this.stopKeepAlive();

    if (this.isConnected()) {
      this.ws!.send(JSON.stringify({ type: "CloseStream" }));
      this.ws!.close();
    }

    this.ws = null;
  }

  isConnected(): boolean {
    return this.ws?.readyState === (WebSocket?.OPEN ?? 1);
  }

  private startKeepAlive(): void {
    this.stopKeepAlive();
    this.keepAliveInterval = setInterval(() => {
      if (this.isConnected()) {
        this.ws!.send(JSON.stringify({ type: "KeepAlive" }));
      }
    }, KEEPALIVE_INTERVAL_MS);
  }

  private stopKeepAlive(): void {
    if (this.keepAliveInterval !== null) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
  }
}
