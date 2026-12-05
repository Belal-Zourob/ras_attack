import fs from "node:fs";
import Database from "better-sqlite3";

export function openDatabase() {
  fs.mkdirSync("data", { recursive: true });
  const db = new Database("data/notes.sqlite");
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT NOT NULL, email TEXT);
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS login_attempts(state TEXT PRIMARY KEY, verifier TEXT NOT NULL, nonce TEXT NOT NULL, browser_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS note_tags(note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE, name TEXT NOT NULL, PRIMARY KEY(note_id,name));
    CREATE TABLE IF NOT EXISTS shares(note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL, PRIMARY KEY(note_id,user_id));
    CREATE TABLE IF NOT EXISTS attachments(id TEXT PRIMARY KEY, note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE, stored_name TEXT NOT NULL, original_name TEXT NOT NULL, mime_type TEXT NOT NULL, size INTEGER NOT NULL, uploader_id TEXT REFERENCES users(id) ON DELETE SET NULL);
    CREATE INDEX IF NOT EXISTS idx_notes_owner ON notes(owner_id);
    CREATE INDEX IF NOT EXISTS idx_shares_user ON shares(user_id);
  `);
  const attachmentColumns = db.prepare("PRAGMA table_info(attachments)").all();
  if (!attachmentColumns.some(column => column.name === "uploader_id")) {
    db.exec("ALTER TABLE attachments ADD COLUMN uploader_id TEXT REFERENCES users(id) ON DELETE SET NULL");
    db.exec("UPDATE attachments SET uploader_id=(SELECT owner_id FROM notes WHERE notes.id=attachments.note_id) WHERE uploader_id IS NULL");
  }
  db.exec("CREATE INDEX IF NOT EXISTS idx_attachments_uploader ON attachments(uploader_id)");
  return db;
}
