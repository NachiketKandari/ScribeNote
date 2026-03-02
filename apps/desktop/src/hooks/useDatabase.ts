import { useState, useEffect, useCallback } from "react";
import Database from "@tauri-apps/plugin-sql";
import {
  createNote,
  getNoteById,
  listNotes,
  updateNote,
  deleteNote,
  searchNotes,
  getSetting,
  setSetting,
  getAllSettings,
  getTauriMigrations,
} from "@scribenote/core";
import type {
  Note,
  NoteCreateInput,
  NoteUpdateInput,
  NoteListFilter,
} from "@scribenote/core";

export function useDatabase() {
  const [db, setDb] = useState<Database | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Database.load("sqlite:scribenote.db")
      .then(async (database) => {
        // Run migrations
        const migrations = getTauriMigrations();
        for (const migration of migrations) {
          await database.execute(migration.sql);
        }
        setDb(database);
        setIsLoading(false);
      })
      .catch((err) => {
        setError(String(err));
        setIsLoading(false);
      });
  }, []);

  return {
    db,
    isLoading,
    error,
    createNote: useCallback(
      (input: NoteCreateInput) =>
        db ? createNote(db, input) : Promise.reject("DB not ready"),
      [db]
    ),
    getNoteById: useCallback(
      (id: string) => (db ? getNoteById(db, id) : Promise.resolve(null)),
      [db]
    ),
    listNotes: useCallback(
      (filter?: NoteListFilter) =>
        db ? listNotes(db, filter) : Promise.resolve([]),
      [db]
    ),
    updateNote: useCallback(
      (id: string, input: NoteUpdateInput) =>
        db ? updateNote(db, id, input) : Promise.reject("DB not ready"),
      [db]
    ),
    deleteNote: useCallback(
      (id: string) =>
        db ? deleteNote(db, id) : Promise.reject("DB not ready"),
      [db]
    ),
    searchNotes: useCallback(
      (query: string) =>
        db ? searchNotes(db, query) : Promise.resolve([]),
      [db]
    ),
    getSetting: useCallback(
      (key: string) =>
        db ? getSetting(db, key) : Promise.resolve(null),
      [db]
    ),
    setSetting: useCallback(
      (key: string, value: string) =>
        db ? setSetting(db, key, value) : Promise.reject("DB not ready"),
      [db]
    ),
    getAllSettings: useCallback(
      () => (db ? getAllSettings(db) : Promise.resolve({})),
      [db]
    ),
  };
}
