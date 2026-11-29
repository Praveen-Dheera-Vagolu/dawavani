import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../data');
const DB_PATH = path.join(DATA_DIR, 'dawavani.db');

let dbInstance = null;

const SAMPLE_PRESCRIPTIONS = [
  {
    sample_key: 'sample_janya_opd',
    label: 'Fever & Acidity OPD (Missing Timing)',
    clinic_name: 'Janya Hospital',
    clinic_phone: '+91-40-27891011',
    language: 'hi',
    items: [
      {
        brand_name: 'Tab Pan-D',
        salt_name: 'pantoprazole + domperidone',
        strength: '40mg',
        appearance: 'yellow capsule',
        aliases: 'peeli goli,yellow capsule,gas,acidity,pet jalan',
        meal_window: 'BEFORE_NASHTA',
        timing_source: 'PHARMACOLOGY_FALLBACK',
        instruction_en: 'Take 1 yellow capsule 30 minutes before morning breakfast with water.',
        instruction_hi: 'Subah chai aur nashte se 30 minute pehle khali pet paani ke saath lein.',
        instruction_te: 'Podduna tiffin ki ara ganta mundu khali kaduputho neellatho vesukondi.',
        food_warning: 'Take 30 mins before morning tea or breakfast on an empty stomach.',
        ocr_confidence: 94,
        risk_tier: 'LOW',
        status: 'VERIFIED',
      },
      {
        brand_name: 'Tab Ibuprofen',
        salt_name: 'ibuprofen',
        strength: '400mg',
        appearance: 'pink oval tablet',
        aliases: 'bukhar,dard,fever,pain,gulabi goli',
        meal_window: 'AFTER_DOPAHAR',
        timing_source: 'PRESCRIPTION',
        instruction_en: 'Take 1 pink tablet strictly after lunch with water.',
        instruction_hi: 'Dopahar ka khana khane ke turant baad paani ke saath lein, khali pet bilkul na lein.',
        instruction_te: 'Madhyahnam bhojanam tarvata matrame neellatho vesukondi, khali kaduputho veyakandi.',
        food_warning: 'Never take on an empty stomach; take strictly after a full meal.',
        ocr_confidence: 91,
        risk_tier: 'MODERATE',
        status: 'VERIFIED',
      },
    ],
  },
  {
    sample_key: 'sample_apollo_chronic',
    label: 'Diabetes & BP Routine (Double-Dose & LASA Test)',
    clinic_name: 'Apollo Clinic Hyderabad',
    clinic_phone: '+91-40-23607777',
    language: 'hi',
    items: [
      {
        brand_name: 'Tab Glycomet',
        salt_name: 'metformin',
        strength: '500mg',
        appearance: 'round white tablet',
        aliases: 'sugar,safed goli,white tablet,madhumeh',
        meal_window: 'AFTER_NASHTA',
        timing_source: 'PRESCRIPTION',
        instruction_en: 'Take 1 round white tablet right after morning breakfast.',
        instruction_hi: 'Subah nashte ke turant baad ek safed goli paani ke saath lein.',
        instruction_te: 'Podduna tiffin tarvata ventane oka tella tablet vesukondi.',
        food_warning: 'Take immediately after breakfast to prevent stomach upset or low sugar.',
        ocr_confidence: 96,
        risk_tier: 'MODERATE',
        status: 'VERIFIED',
      },
      {
        brand_name: 'Tab Telma',
        salt_name: 'telmisartan',
        strength: '40mg',
        appearance: 'small white tablet',
        aliases: 'bp,blood pressure,choti goli',
        meal_window: 'AFTER_NASHTA',
        timing_source: 'PRESCRIPTION',
        instruction_en: 'Take 1 small BP tablet every morning after breakfast. Verify foil strip first.',
        instruction_hi: 'Roz subah nashte ke baad BP ki choti goli lein. Pehle patte par naam jaanch lein.',
        instruction_te: 'Prati roju podduna tiffin tarvata BP tablet vesukondi. Munduga strip check cheyandi.',
        food_warning: 'Verify blister foil says Telmisartan (commonly confused with Telsar/other brands).',
        ocr_confidence: 90,
        risk_tier: 'MODERATE',
        status: 'LASA_WARNING',
      },
    ],
  },
  {
    sample_key: 'sample_city_highrisk',
    label: 'Blurry Steroid Slip (Low-Confidence Refusal Test)',
    clinic_name: 'City Care OPD',
    clinic_phone: '+91-40-23456789',
    language: 'hi',
    items: [
      {
        brand_name: 'Tab Prednisolone',
        salt_name: 'prednisolone',
        strength: '10mg',
        appearance: 'small flat white tablet',
        aliases: 'steroid,sujan,swelling',
        meal_window: 'UNRESOLVED',
        timing_source: 'BLOCKED',
        instruction_en: 'Dosage unclear on slip. Please call the clinic before taking this medicine.',
        instruction_hi: 'Doctor ki likhavat saaf nahi hai aur yeh tez dawai hai. Lene se pehle clinic par phone karein.',
        instruction_te: 'Doctor ratha sarigga kanipinchadam ledu. Ee mandu vesukune mundu clinic ki call cheyandi.',
        food_warning: 'High-risk steroid with unclear handwritten dosage. Do NOT guess.',
        ocr_confidence: 68,
        risk_tier: 'HIGH',
        status: 'NEEDS_VERIFICATION',
      },
    ],
  },
];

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

function seedPrescriptions(db) {
  const findBySampleKey = db.prepare(
    'SELECT id FROM prescriptions WHERE sample_key = ?'
  );
  const insertPrescription = db.prepare(`
    INSERT INTO prescriptions (sample_key, label, clinic_name, clinic_phone, language)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertRegimenItem = db.prepare(`
    INSERT INTO regimen_items (
      prescription_id, brand_name, salt_name, strength, appearance, aliases,
      meal_window, timing_source, instruction_en, instruction_hi, instruction_te,
      food_warning, ocr_confidence, risk_tier, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertAuditEvent = db.prepare(`
    INSERT INTO audit_events (prescription_id, event_type, details)
    VALUES (?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const sample of SAMPLE_PRESCRIPTIONS) {
      const existing = findBySampleKey.get(sample.sample_key);
      if (existing) {
        continue;
      }

      const result = insertPrescription.run(
        sample.sample_key,
        sample.label,
        sample.clinic_name,
        sample.clinic_phone,
        sample.language
      );
      const prescriptionId = Number(result.lastInsertRowid);

      for (const item of sample.items) {
        insertRegimenItem.run(
          prescriptionId,
          item.brand_name,
          item.salt_name,
          item.strength,
          item.appearance,
          item.aliases,
          item.meal_window,
          item.timing_source,
          item.instruction_en,
          item.instruction_hi,
          item.instruction_te,
          item.food_warning,
          item.ocr_confidence,
          item.risk_tier,
          item.status
        );
      }

      insertAuditEvent.run(
        prescriptionId,
        'SAMPLE_SEEDED',
        JSON.stringify({
          sample_key: sample.sample_key,
          items_count: sample.items.length,
        })
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/**
 * Initializes the SQLite database in server/data/dawavani.db,
 * creates tables if missing, and seeds sample prescriptions idempotently.
 */
export function initDatabase() {
  if (dbInstance) {
    return dbInstance;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  createSchema(db);
  seedPrescriptions(db);
  dbInstance = db;
  return dbInstance;
}

export function getDb() {
  return dbInstance ?? initDatabase();
}
