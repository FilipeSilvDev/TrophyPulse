import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'

let db: Database.Database | null = null

export function initDatabase(): Database.Database {
  if (db) return db

  const dbPath = join(app.getPath('userData'), 'trophypulse.db')
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')

  db.exec(`
    CREATE TABLE IF NOT EXISTS games (
      app_id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      icon_url TEXT,
      last_played INTEGER,
      total_achievements INTEGER DEFAULT 0,
      unlocked_achievements INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      app_id INTEGER NOT NULL,
      api_name TEXT NOT NULL,
      display_name TEXT NOT NULL,
      description TEXT,
      icon_url TEXT,
      rarity REAL,
      tier TEXT CHECK(tier IN ('bronze', 'silver', 'gold', 'platinum', 'rare')),
      unlocked INTEGER DEFAULT 0,
      unlocked_at INTEGER,
      notified INTEGER DEFAULT 0,
      FOREIGN KEY (app_id) REFERENCES games(app_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)

  return db
}

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return db
}

export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}
