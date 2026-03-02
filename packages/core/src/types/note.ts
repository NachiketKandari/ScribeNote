import type { TranscriptionSegment } from './transcription';

export type NoteColor = 'yellow' | 'blue' | 'green' | 'pink' | 'purple' | 'orange';

export interface Note {
  id: string;
  title: string;
  content: string;
  rawSegments: TranscriptionSegment[];
  color: NoteColor;
  createdAt: string;
  updatedAt: string;
  durationMs: number;
  wordCount: number;
  isPinned: boolean;
}

export interface NoteCreateInput {
  title: string;
  content: string;
  rawSegments: TranscriptionSegment[];
  color?: NoteColor;
  durationMs: number;
  wordCount: number;
}

export interface NoteUpdateInput {
  title?: string;
  content?: string;
  color?: NoteColor;
  isPinned?: boolean;
}

export interface NoteListFilter {
  color?: NoteColor;
  isPinned?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}
