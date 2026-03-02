export const CREATE_NOTES_TABLE = `
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  raw_segments TEXT NOT NULL DEFAULT '[]',
  color TEXT NOT NULL DEFAULT 'yellow',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  word_count INTEGER NOT NULL DEFAULT 0,
  is_pinned INTEGER NOT NULL DEFAULT 0
);`;

export const CREATE_SETTINGS_TABLE = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);`;

export const CREATE_INDEXES = `
CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(created_at);
CREATE INDEX IF NOT EXISTS idx_notes_is_pinned ON notes(is_pinned);
`;

export function getTauriMigrations() {
  return [
    {
      version: 1,
      description: 'create_initial_tables',
      sql: `${CREATE_NOTES_TABLE}\n${CREATE_SETTINGS_TABLE}\n${CREATE_INDEXES}`,
      kind: 'Up' as const,
    },
  ];
}
