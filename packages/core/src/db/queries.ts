import type { Note, NoteCreateInput, NoteUpdateInput, NoteListFilter } from '../types';

declare const crypto: { randomUUID(): string };

interface NoteRow {
  id: string;
  title: string;
  content: string;
  raw_segments: string;
  color: string;
  created_at: string;
  updated_at: string;
  duration_ms: number;
  word_count: number;
  is_pinned: number;
}

function rowToNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    rawSegments: JSON.parse(row.raw_segments),
    color: row.color as Note['color'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    durationMs: row.duration_ms,
    wordCount: row.word_count,
    isPinned: row.is_pinned === 1,
  };
}

export async function createNote(db: any, input: NoteCreateInput): Promise<Note> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString().replace('T', ' ').replace('Z', '').slice(0, 19);
  const rawSegments = JSON.stringify(input.rawSegments);
  const color = input.color ?? 'yellow';

  await db.execute(
    `INSERT INTO notes (id, title, content, raw_segments, color, created_at, updated_at, duration_ms, word_count, is_pinned)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0)`,
    [id, input.title, input.content, rawSegments, color, now, now, input.durationMs, input.wordCount],
  );

  return {
    id,
    title: input.title,
    content: input.content,
    rawSegments: input.rawSegments,
    color,
    createdAt: now,
    updatedAt: now,
    durationMs: input.durationMs,
    wordCount: input.wordCount,
    isPinned: false,
  };
}

export async function getNoteById(db: any, id: string): Promise<Note | null> {
  const rows: NoteRow[] = await db.select('SELECT * FROM notes WHERE id = $1', [id]);
  if (rows.length === 0) return null;
  return rowToNote(rows[0]);
}

export async function listNotes(db: any, filter?: NoteListFilter): Promise<Note[]> {
  const conditions: string[] = [];
  const bindings: unknown[] = [];
  let paramIdx = 1;

  if (filter?.color) {
    conditions.push(`color = $${paramIdx++}`);
    bindings.push(filter.color);
  }
  if (filter?.isPinned !== undefined) {
    conditions.push(`is_pinned = $${paramIdx++}`);
    bindings.push(filter.isPinned ? 1 : 0);
  }
  if (filter?.search) {
    conditions.push(`(title LIKE $${paramIdx} OR content LIKE $${paramIdx})`);
    paramIdx++;
    bindings.push(`%${filter.search}%`);
  }

  let sql = 'SELECT * FROM notes';
  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ');
  }
  sql += ' ORDER BY is_pinned DESC, created_at DESC';

  if (filter?.limit) {
    sql += ` LIMIT $${paramIdx++}`;
    bindings.push(filter.limit);
  }
  if (filter?.offset) {
    sql += ` OFFSET $${paramIdx++}`;
    bindings.push(filter.offset);
  }

  const rows: NoteRow[] = await db.select(sql, bindings);
  return rows.map(rowToNote);
}

export async function updateNote(db: any, id: string, input: NoteUpdateInput): Promise<Note> {
  const sets: string[] = [];
  const bindings: unknown[] = [];
  let paramIdx = 1;

  if (input.title !== undefined) {
    sets.push(`title = $${paramIdx++}`);
    bindings.push(input.title);
  }
  if (input.content !== undefined) {
    sets.push(`content = $${paramIdx++}`);
    bindings.push(input.content);
  }
  if (input.color !== undefined) {
    sets.push(`color = $${paramIdx++}`);
    bindings.push(input.color);
  }
  if (input.isPinned !== undefined) {
    sets.push(`is_pinned = $${paramIdx++}`);
    bindings.push(input.isPinned ? 1 : 0);
  }

  const now = new Date().toISOString().replace('T', ' ').replace('Z', '').slice(0, 19);
  sets.push(`updated_at = $${paramIdx++}`);
  bindings.push(now);

  bindings.push(id);
  await db.execute(
    `UPDATE notes SET ${sets.join(', ')} WHERE id = $${paramIdx}`,
    bindings,
  );

  const updated = await getNoteById(db, id);
  if (!updated) throw new Error(`Note not found: ${id}`);
  return updated;
}

export async function deleteNote(db: any, id: string): Promise<void> {
  await db.execute('DELETE FROM notes WHERE id = $1', [id]);
}

export async function searchNotes(db: any, query: string): Promise<Note[]> {
  const rows: NoteRow[] = await db.select(
    `SELECT * FROM notes WHERE title LIKE $1 OR content LIKE $1 ORDER BY is_pinned DESC, created_at DESC`,
    [`%${query}%`],
  );
  return rows.map(rowToNote);
}

export async function getSetting(db: any, key: string): Promise<string | null> {
  const rows: Array<{ key: string; value: string }> = await db.select(
    'SELECT value FROM settings WHERE key = $1',
    [key],
  );
  if (rows.length === 0) return null;
  return rows[0].value;
}

export async function setSetting(db: any, key: string, value: string): Promise<void> {
  await db.execute(
    `INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = $2`,
    [key, value],
  );
}

export async function getAllSettings(db: any): Promise<Record<string, string>> {
  const rows: Array<{ key: string; value: string }> = await db.select(
    'SELECT key, value FROM settings',
    [],
  );
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}
