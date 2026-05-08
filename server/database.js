const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const cfg = require('../config');

fs.mkdirSync(path.dirname(cfg.DB_PATH), { recursive: true });

const db = new Database(cfg.DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS procedures (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT NOT NULL,
  description  TEXT,
  machine      TEXT,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  approved_by  TEXT,
  approved_at  DATETIME,
  status       TEXT DEFAULT 'draft'
);

CREATE TABLE IF NOT EXISTS steps (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  procedure_id       INTEGER REFERENCES procedures(id) ON DELETE CASCADE,
  order_index        INTEGER NOT NULL,
  title              TEXT NOT NULL,
  instruction        TEXT NOT NULL,
  warning            TEXT,
  is_critical        BOOLEAN DEFAULT 0,
  frame_path         TEXT,
  overlay_data       TEXT,
  duration_estimate  INTEGER
);

CREATE TABLE IF NOT EXISTS sessions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  procedure_id   INTEGER REFERENCES procedures(id),
  operator_name  TEXT,
  started_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at   DATETIME,
  completed      BOOLEAN DEFAULT 0,
  notes          TEXT
);

CREATE TABLE IF NOT EXISTS session_steps (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id   INTEGER REFERENCES sessions(id) ON DELETE CASCADE,
  step_id      INTEGER REFERENCES steps(id),
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  time_spent   INTEGER
);

CREATE TABLE IF NOT EXISTS trainings (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  procedure_id        INTEGER REFERENCES procedures(id) ON DELETE CASCADE,
  video_path          TEXT,
  transcript          TEXT,
  ai_generated_steps  TEXT,
  created_at          DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);

module.exports = db;
