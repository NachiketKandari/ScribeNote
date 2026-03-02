export interface DeepgramWord {
  word: string;
  start: number;
  end: number;
  confidence: number;
  punctuated_word?: string;
}

export interface DeepgramResult {
  channel_index: [number, number];
  duration: number;
  start: number;
  is_final: boolean;
  speech_final: boolean;
  channel: {
    alternatives: Array<{
      transcript: string;
      confidence: number;
      words: DeepgramWord[];
    }>;
  };
}

export interface TranscriptionSegment {
  id: string;
  text: string;
  words: DeepgramWord[];
  startTime: number;
  endTime: number;
  isFinal: boolean;
}

export type TranscriptionStatus = 'idle' | 'connecting' | 'listening' | 'processing' | 'error';
