import { getDb } from './database.js';

function getTodayISTDateString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Computes pending_items on a hydrated prescription:
 * all regimen_items where status !== 'NEEDS_VERIFICATION' and not yet logged today.
 */
export function attachPendingItems(prescription) {
  if (!prescription) return null;
  const items = prescription.regimen_items || [];
  const pendingItems = items.filter(
    (item) =>
      item.status !== 'NEEDS_VERIFICATION' &&
      (!Array.isArray(item.dose_logs) || item.dose_logs.length === 0)
  );

  return {
    ...prescription,
    pending_items: pendingItems,
  };
}

function hydratePrescriptionItems(db, prescription, today) {
  const getItemsStmt = db.prepare(
    'SELECT * FROM regimen_items WHERE prescription_id = ? ORDER BY id ASC'
  );
  const getTodayLogsStmt = db.prepare(
    'SELECT * FROM dose_logs WHERE regimen_item_id = ? AND log_date = ? ORDER BY taken_at ASC'
  );

  const items = getItemsStmt.all(prescription.id).map((item) => {
    const doseLogs = getTodayLogsStmt.all(item.id, today);
    return {
      ...item,
      dose_logs: doseLogs,
    };
  });

  return attachPendingItems({
    ...prescription,
    regimen_items: items,
  });
}

/**
 * Fetches prescriptions with nested regimen_items, today's IST dose_logs, and pending_items.
 */
export function getAllPrescriptions({ samplesOnly = false } = {}) {
  const db = getDb();
  const today = getTodayISTDateString();

  const prescriptionQuery = samplesOnly
    ? 'SELECT * FROM prescriptions WHERE sample_key IS NOT NULL ORDER BY id ASC'
    : 'SELECT * FROM prescriptions ORDER BY id ASC';

  const prescriptions = db.prepare(prescriptionQuery).all();
  if (prescriptions.length === 0) {
    return [];
  }

  return prescriptions.map((prescription) =>
    hydratePrescriptionItems(db, prescription, today)
  );
}

export function getSamplePrescriptions() {
  return getAllPrescriptions({ samplesOnly: true });
}

/**
 * Fetches a single prescription by ID with nested regimen_items, today's IST dose_logs, and pending_items.
 */
export function getPrescriptionById(prescriptionId) {
  const db = getDb();
  const prescription = db
    .prepare('SELECT * FROM prescriptions WHERE id = ?')
    .get(prescriptionId);

  if (!prescription) {
    return null;
  }

  return hydratePrescriptionItems(db, prescription, getTodayISTDateString());
}

/**
 * Fetches a single sample prescription by sample_key.
 */
export function getPrescriptionBySampleKey(sampleKey) {
  const db = getDb();
  const prescription = db
    .prepare('SELECT * FROM prescriptions WHERE sample_key = ?')
    .get(sampleKey);

  if (!prescription) {
    return null;
  }

  return hydratePrescriptionItems(db, prescription, getTodayISTDateString());
}

/**
 * Inserts a new prescription and its safety-processed regimen_items in a transaction,
 * returning the full created record.
 */
export function insertPrescriptionWithItems(prescriptionData, processedItems = []) {
  const db = getDb();

  const insertPrescriptionStmt = db.prepare(`
    INSERT INTO prescriptions (sample_key, label, clinic_name, clinic_phone, language)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertItemStmt = db.prepare(`
    INSERT INTO regimen_items (
      prescription_id, brand_name, salt_name, strength, appearance, aliases,
      meal_window, timing_source, instruction_en, instruction_hi, instruction_te,
      food_warning, ocr_confidence, risk_tier, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let createdPrescriptionId;

  db.exec('BEGIN');
  try {
    const rxResult = insertPrescriptionStmt.run(
      prescriptionData.sample_key ?? null,
      prescriptionData.label ?? 'Uploaded Prescription',
      prescriptionData.clinic_name ?? 'Unknown Clinic',
      prescriptionData.clinic_phone ?? null,
      prescriptionData.language ?? 'hi'
    );
    createdPrescriptionId = Number(rxResult.lastInsertRowid);

    for (const item of processedItems) {
      const foodWarning = item.food_warning ?? item.food_warning_en ?? null;
      insertItemStmt.run(
        createdPrescriptionId,
        item.brand_name,
        item.salt_name,
        item.strength ?? null,
        item.appearance ?? null,
        item.aliases ?? null,
        item.meal_window,
        item.timing_source,
        item.instruction_en ?? null,
        item.instruction_hi ?? null,
        item.instruction_te ?? null,
        foodWarning,
        item.ocr_confidence ?? null,
        item.risk_tier,
        item.status
      );
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return getPrescriptionById(createdPrescriptionId);
}

/**
 * Checks for an existing dose_log for a regimen item, date, and meal window.
 */
export function getDoseLogForWindow(regimenItemId, logDate, mealWindow) {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT * FROM dose_logs WHERE regimen_item_id = ? AND log_date = ? AND meal_window = ? ORDER BY id DESC LIMIT 1'
    )
    .get(regimenItemId, logDate, mealWindow);
  return row ?? null;
}

/**
 * Inserts a dose_log record for the specified regimen item, date, and meal window.
 */
export function insertDoseLog(regimenItemId, logDate, mealWindow) {
  const db = getDb();
  const result = db
    .prepare(
      'INSERT INTO dose_logs (regimen_item_id, log_date, meal_window) VALUES (?, ?, ?)'
    )
    .run(regimenItemId, logDate, mealWindow);

  return db
    .prepare('SELECT * FROM dose_logs WHERE id = ?')
    .get(Number(result.lastInsertRowid));
}

/**
 * Records an immutable audit event in audit_events.
 */
export function insertAuditEvent(prescriptionId, eventType, details) {
  const db = getDb();
  const serializedDetails =
    details === undefined || details === null
      ? null
      : typeof details === 'string'
        ? details
        : JSON.stringify(details);

  const result = db
    .prepare(
      'INSERT INTO audit_events (prescription_id, event_type, details) VALUES (?, ?, ?)'
    )
    .run(prescriptionId ?? null, eventType, serializedDetails);

  return db
    .prepare('SELECT * FROM audit_events WHERE id = ?')
    .get(Number(result.lastInsertRowid));
}

/**
 * Lists audit events associated with a prescription.
 */
export function getAuditEventsByPrescription(prescriptionId) {
  const db = getDb();
  return db
    .prepare(
      'SELECT * FROM audit_events WHERE prescription_id = ? ORDER BY id ASC'
    )
    .all(prescriptionId);
}

/**
 * Clears today's IST dose_logs for a prescription's regimen_items and all audit_events
 * for that prescription (preserving SAMPLE_SEEDED if desired? No, prompt says:
 * "deletes rows in dose_logs for today's log_date belonging to that prescription's regimen_items,
 *  and deletes audit_events for that prescriptionId, returning { clearedDoseLogs, clearedAuditEvents }").
 */
export function resetTodayDosesAndAudits(prescriptionId, todayIST = getTodayISTDateString()) {
  const db = getDb();
  let clearedDoseLogs = 0;
  let clearedAuditEvents = 0;

  db.exec('BEGIN');
  try {
    const doseResult = db
      .prepare(
        `DELETE FROM dose_logs
         WHERE log_date = ?
           AND regimen_item_id IN (
             SELECT id FROM regimen_items WHERE prescription_id = ?
           )`
      )
      .run(todayIST, prescriptionId);
    clearedDoseLogs = Number(doseResult.changes ?? 0);

    const auditResult = db
      .prepare('DELETE FROM audit_events WHERE prescription_id = ?')
      .run(prescriptionId);
    clearedAuditEvents = Number(auditResult.changes ?? 0);

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return { clearedDoseLogs, clearedAuditEvents };
}

/**
 * Stores a hashed DawaVani API key in SQLite and returns the public metadata row.
 */
export function createApiKeyRecord({ keyPrefix, keyHash, label = 'Browser Kiosk Key' }) {
  const db = getDb();
  const result = db
    .prepare(
      'INSERT INTO api_keys (key_prefix, key_hash, label) VALUES (?, ?, ?)'
    )
    .run(keyPrefix, keyHash, String(label || 'Browser Kiosk Key').slice(0, 80));

  return db
    .prepare(
      'SELECT id, key_prefix, label, created_at, last_used_at, revoked FROM api_keys WHERE id = ?'
    )
    .get(Number(result.lastInsertRowid));
}

/**
 * Looks up an active (non-revoked) DawaVani API key by its SHA-256 hash.
 */
export function findActiveApiKeyByHash(keyHash) {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, key_prefix, label, created_at, last_used_at, revoked FROM api_keys WHERE key_hash = ? AND revoked = 0'
    )
    .get(keyHash);
  return row ?? null;
}

export function touchApiKeyUsage(id) {
  const db = getDb();
  db.prepare(
    "UPDATE api_keys SET last_used_at = datetime('now') WHERE id = ?"
  ).run(id);
}

export function listApiKeyRecords() {
  const db = getDb();
  return db
    .prepare(
      'SELECT id, key_prefix, label, created_at, last_used_at, revoked FROM api_keys WHERE revoked = 0 ORDER BY id DESC'
    )
    .all();
}

export function revokeApiKeyById(id) {
  const db = getDb();
  const res = db
    .prepare('UPDATE api_keys SET revoked = 1 WHERE id = ? AND revoked = 0')
    .run(id);
  return Number(res.changes ?? 0) > 0;
}

