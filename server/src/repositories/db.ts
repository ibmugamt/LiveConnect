import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { DATABASE_PATH } from '../config';

let _db: Database.Database | null = null;
let _currentPath: string | null = null;

export function getDb(dbPathOverride?: string): Database.Database {
  if (_db && !dbPathOverride) {
    return _db;
  }

  const targetPath = dbPathOverride ?? process.env.TEST_DATABASE_PATH ?? DATABASE_PATH;
  if (_db && _currentPath !== targetPath) {
    _db.close();
    _db = null;
  }
  if (!_db) {
    const dir = path.dirname(targetPath);
    if (targetPath !== ':memory:' && !fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    _db = new Database(targetPath);
    _currentPath = targetPath;
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
    initSchema(_db);
  }
  return _db;
}

export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = null;
    _currentPath = null;
  }
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      original_file_name TEXT NOT NULL,
      original_file_type TEXT NOT NULL CHECK(original_file_type IN ('pdf','pptx')),
      stored_file_path TEXT NOT NULL,
      pdf_file_path TEXT NOT NULL,
      page_count INTEGER NOT NULL DEFAULT 0,
      google_form_url TEXT NOT NULL,
      created_at TEXT NOT NULL,
      ended_at TEXT
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id),
      source_response_id TEXT,
      dedupe_key TEXT NOT NULL,
      question_text TEXT NOT NULL,
      attendee_name TEXT,
      submitted_at TEXT,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','approved','hidden','answered')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(session_id, dedupe_key)
    );

    CREATE TABLE IF NOT EXISTS sync_state (
      session_id TEXT PRIMARY KEY REFERENCES sessions(id),
      last_attempt_at TEXT,
      last_success_at TEXT,
      last_error TEXT,
      last_received_count INTEGER NOT NULL DEFAULT 0,
      last_inserted_count INTEGER NOT NULL DEFAULT 0
    );
  `);
}
