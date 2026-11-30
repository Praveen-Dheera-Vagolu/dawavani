import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { seedSamplePrescriptions } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../data');
const DB_PATH = path.join(DATA_DIR, 'dawavani.db');

let dbInstance = null;

function createSchema(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS prescriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sample_key TEXT UNIQUE,
      label TEXT NOT NULL,
      clinic_name TEXT NOT NULL,
      clinic_phone TEXT,
      language TEXT NOT NULL DEFAULT 'hi',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS regimen_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prescription_id INTEGER NOT NULL,
      brand_name TEXT NOT NULL,
      salt_name TEXT NOT NULL,
      strength TEXT,
      appearance TEXT,
      aliases TEXT,
      meal_window TEXT NOT NULL,
      timing_source TEXT NOT NULL,
      instruction_en TEXT,
      instruction_hi TEXT,
      instruction_te TEXT,
      food_warning TEXT,
      ocr_confidence INTEGER,
      risk_tier TEXT NOT NULL,
      status TEXT NOT NULL,
      FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS dose_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      regimen_item_id INTEGER NOT NULL,
      log_date TEXT NOT NULL,
      meal_window TEXT NOT NULL,
      taken_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (regimen_item_id) REFERENCES regimen_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prescription_id INTEGER,
      event_type TEXT NOT NULL,
      details TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key_prefix TEXT NOT NULL,
      key_hash TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_used_at TEXT,
      revoked INTEGER NOT NULL DEFAULT 0
    );
  `);
}

/**
 * Initializes the SQLite database in server/data/dawavani.db,
 * creates tables if missing, and seeds the 2 Round 2 sample prescriptions idempotently.
 */
export function initDatabase() {
  if (dbInstance) {
    return dbInstance;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  createSchema(db);
  seedSamplePrescriptions(db);
  dbInstance = db;
  return dbInstance;
}

export function getDb() {
  return dbInstance ?? initDatabase();
}
