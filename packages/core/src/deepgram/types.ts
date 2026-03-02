import type { DeepgramResult } from "../types/transcription";

export interface DeepgramStreamConfig {
  apiKey: string;
  model?: string;
  language?: string;
  sampleRate?: number;
  encoding?: string;
  channels?: number;
  punctuate?: boolean;
  interimResults?: boolean;
  utteranceEndMs?: number;
  vadEvents?: boolean;
  smartFormat?: boolean;
}

export interface DeepgramStreamCallbacks {
  onTranscript?: (result: DeepgramResult, isFinal: boolean) => void;
  onError?: (error: Error) => void;
  onOpen?: () => void;
  onClose?: (code: number, reason: string) => void;
}
