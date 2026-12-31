/**
 * SQLite connection and schema.
 *
 * Uses better-sqlite3 (synchronous, which keeps the repository code simple).
 * Pass ':memory:' as the path for tests so each run starts from a clean slate.
 */

import Database from 'better-sqlite3';

export type DB = Database.Database;

export function createDatabase(path = 'permitflow.db'): DB {
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}

function migrate(db: DB): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS permits (
      id          TEXT PRIMARY KEY,
      reference   TEXT NOT NULL UNIQUE,
      title       TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      location    TEXT NOT NULL DEFAULT '',
      work_type   TEXT NOT NULL,
      risk_level  TEXT NOT NULL,
      requested_by TEXT NOT NULL,
      start_date  TEXT NOT NULL,
      end_date    TEXT NOT NULL,
      status      TEXT NOT NULL,
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id          TEXT PRIMARY KEY,
      permit_id   TEXT NOT NULL REFERENCES permits(id) ON DELETE CASCADE,
      action      TEXT NOT NULL,
      actor_role  TEXT NOT NULL,
      actor       TEXT NOT NULL,
      from_status TEXT NOT NULL,
      to_status   TEXT NOT NULL,
      comment     TEXT,
      created_at  TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_permit ON audit_events(permit_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_permits_status ON permits(status);
  `);
}
