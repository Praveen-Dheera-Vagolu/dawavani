import assert from 'node:assert/strict';
import { getDb, initDatabase } from './db/database.js';
import {
  getAuditEventsByPrescription,
  getSamplePrescriptions,
} from './db/queries.js';
import {
  decodeLatinShorthand,
  evaluatePrescriptionItem,
} from './engine/safetyEngine.js';
import {
  attemptLogDose,
  checkDoseStatus,
  getCurrentMealWindowIST,
  getTodayISTDate,
} from './engine/doseGuard.js';
import {
  normalizeSaltText,
  verifyBlisterStrip,
} from './engine/stripMatcher.js';
import { normalizeVoiceQuery } from './engine/intentNormalizer.js';

initDatabase();
const db = getDb();

const initialMaxDoseLogId = db
  .prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM dose_logs')
  .get().maxId;
const initialMaxAuditEventId = db
  .prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM audit_events')
  .get().maxId;

try {
  const samples = getSamplePrescriptions();
  const janyaRx = samples.find((p) => p.sample_key === 'sample_janya_opd');
  const apolloRx = samples.find((p) => p.sample_key === 'sample_apollo_chronic');
  assert.ok(janyaRx, 'Expected seeded sample_janya_opd prescription');
  assert.ok(apolloRx, 'Expected seeded sample_apollo_chronic prescription');

  // Test 1: Missing-timing fallback (Tab Pan-D)
  const panDResult = evaluatePrescriptionItem(
    {
      brand_name: 'Tab Pan-D',
      salt_name: 'pantoprazole + domperidone',
      strength: '40mg',
      appearance: 'yellow capsule',
      aliases: 'peeli goli,yellow capsule,gas,acidity',
      frequency_raw: '',
      meal_raw: '',
      ocr_confidence: 94,
    },
    '+91-40-27891011'
  );
  assert.equal(panDResult.meal_window, 'BEFORE_NASHTA');
  assert.equal(panDResult.timing_source, 'PHARMACOLOGY_FALLBACK');
  assert.equal(panDResult.status, 'VERIFIED');
  assert.ok(panDResult.instruction_hi && panDResult.instruction_te && panDResult.food_warning);

  // Also verify 1-0-1 / BD schedule_windows contract
  const bdDecoded = decodeLatinShorthand('1-0-1', 'PC');
  assert.equal(bdDecoded.meal_window, 'AFTER_NASHTA');
  assert.deepEqual(bdDecoded.schedule_windows, ['AFTER_NASHTA', 'AFTER_RAAT']);
  console.log('PASS Test 1: Missing-timing pharmacology fallback & shorthand decoding');

  // Test 2: Low-confidence & High-risk refusal (Tab Prednisolone 10mg)
  const predResult = evaluatePrescriptionItem(
    {
      brand_name: 'Tab Prednisolone',
      salt_name: 'prednisolone',
      strength: '10mg',
      appearance: 'small flat white tablet',
      aliases: 'steroid,sujan',
      frequency_raw: '',
      meal_raw: '',
      ocr_confidence: 68,
    },
    '+91-40-23456789'
  );
  assert.equal(predResult.status, 'NEEDS_VERIFICATION');
  assert.equal(predResult.timing_source, 'BLOCKED');
  assert.equal(predResult.meal_window, 'UNRESOLVED');
  assert.ok(predResult.instruction_en.includes('+91-40-23456789'));

  // High-risk drug with high confidence (92) but missing timing must still block in Gate 2
  const predGate2 = evaluatePrescriptionItem(
    {
      brand_name: 'Tab Prednisolone',
      salt_name: 'prednisolone',
      strength: '10mg',
      frequency_raw: '',
      meal_raw: '',
      ocr_confidence: 92,
    },
    '+91-40-23456789'
  );
  assert.equal(predGate2.status, 'NEEDS_VERIFICATION');
  assert.equal(predGate2.timing_source, 'BLOCKED');
  console.log('PASS Test 2: Low-confidence & High-risk drug refusal');

  // Test 3: LASA warning (Tab Glycomet at confidence 88)
  const glycometLasa = evaluatePrescriptionItem(
    {
      brand_name: 'Tab Glycomet',
      salt_name: 'metformin',
      strength: '500mg',
      frequency_raw: '1-0-0',
      meal_raw: 'PC',
      ocr_confidence: 88,
    },
    '+91-40-23607777'
  );
  assert.equal(glycometLasa.status, 'LASA_WARNING');
  assert.ok(glycometLasa.lasa_warning_hi && glycometLasa.lasa_warning_te);
  console.log('PASS Test 3: LASA brand conflict warning');

  // Test 4: Stateful double-dose lockout on today's IST date
  const todayIST = getTodayISTDate();
  assert.match(todayIST, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(
    ['AFTER_NASHTA', 'AFTER_DOPAHAR', 'AFTER_RAAT'].includes(getCurrentMealWindowIST())
  );

  const glycometItem = apolloRx.regimen_items.find((i) =>
    i.brand_name.toLowerCase().includes('glycomet')
  );
  assert.ok(glycometItem, 'Expected Tab Glycomet in Apollo Rx');

  const beforeStatus = checkDoseStatus(glycometItem.id, glycometItem.meal_window);
  assert.equal(beforeStatus.taken, false);

  const firstAttempt = attemptLogDose(apolloRx.id, glycometItem);
  assert.equal(firstAttempt.allowed, true);
  assert.equal(firstAttempt.action, 'DOSE_LOGGED');

  const secondAttempt = attemptLogDose(apolloRx.id, glycometItem);
  assert.equal(secondAttempt.allowed, false);
  assert.equal(secondAttempt.action, 'BLOCK_DOUBLE_DOSE');
  assert.ok(secondAttempt.previousTakenAt);

  const auditEventsAfterDose = getAuditEventsByPrescription(apolloRx.id);
  const blockEvent = auditEventsAfterDose.find(
    (e) => e.id > initialMaxAuditEventId && e.event_type === 'DOUBLE_DOSE_BLOCK'
  );
  assert.ok(blockEvent, 'Expected DOUBLE_DOSE_BLOCK audit event');
  console.log('PASS Test 4: Stateful IST double-dose lockout & audit log');

  // Test 5: Blister strip salt matching (string + object) and mismatch alert
  assert.deepEqual(normalizeSaltText('Brufen 400 (Ibuprofen IP 400mg)'), [
    'brufen ibuprofen',
  ]);

  const matchStr = verifyBlisterStrip(
    janyaRx.id,
    'Brufen 400 (Ibuprofen IP 400mg)',
    janyaRx.regimen_items
  );
  assert.equal(matchStr.match, true);
  assert.equal(matchStr.action, 'STRIP_MATCH');
  assert.equal(matchStr.matchedItem.brand_name, 'Tab Ibuprofen');

  const matchObj = verifyBlisterStrip(
    janyaRx.id,
    { brand_name: 'Brufen 400', salt_name: 'Ibuprofen' },
    janyaRx.regimen_items
  );
  assert.equal(matchObj.match, true);
  assert.equal(matchObj.action, 'STRIP_MATCH');
  assert.equal(matchObj.matchedItem.brand_name, 'Tab Ibuprofen');

  const mismatchRes = verifyBlisterStrip(
    apolloRx.id,
    'Glizid 80 (Gliclazide)',
    apolloRx.regimen_items
  );
  assert.equal(mismatchRes.match, false);
  assert.equal(mismatchRes.action, 'STRIP_MISMATCH_ALERT');

  const auditEventsAfterStrip = getAuditEventsByPrescription(apolloRx.id);
  const mismatchAudit = auditEventsAfterStrip.find(
    (e) => e.id > initialMaxAuditEventId && e.event_type === 'STRIP_MISMATCH'
  );
  assert.ok(mismatchAudit, 'Expected STRIP_MISMATCH audit event');
  console.log('PASS Test 5: Blister strip salt matcher (string, object & mismatch)');

  // Test 6: Vernacular intent normalization (Romanized + Devanagari + Telugu + noise)
  const q1 = normalizeVoiceQuery(
    'Ye peeli goli khali pet leni hai ya khana khake?',
    janyaRx.regimen_items,
    'hi-IN'
  );
  assert.equal(q1.intent, 'CHECK_FOOD');
  assert.equal(q1.matchedItem?.brand_name, 'Tab Pan-D');

  const q2 = normalizeVoiceQuery(
    'Podduna tiffin tarvata sugar tablet marchipoyanu malli vesukovala?',
    apolloRx.regimen_items,
    'te-IN'
  );
  assert.equal(q2.intent, 'CHECK_DOUBLE_DOSE');
  assert.equal(q2.matchedItem?.brand_name, 'Tab Glycomet');

  const q3Devanagari = normalizeVoiceQuery(
    'यह पीली गोली खाली पेट लेनी है?',
    janyaRx.regimen_items,
    'hi-IN'
  );
  assert.equal(q3Devanagari.intent, 'CHECK_FOOD');
  assert.equal(q3Devanagari.matchedItem?.brand_name, 'Tab Pan-D');

  const q4Telugu = normalizeVoiceQuery(
    'పొద్దున టిఫిన్ తర్వాత షుగర్ మాత్ర మళ్ళీ వేసుకోవాలా?',
    apolloRx.regimen_items,
    'te-IN'
  );
  assert.equal(q4Telugu.intent, 'CHECK_DOUBLE_DOSE');
  assert.equal(q4Telugu.matchedItem?.brand_name, 'Tab Glycomet');

  const q5Precedence = normalizeVoiceQuery(
    'Subah ki sugar goli le li, kya dobara le loon?',
    apolloRx.regimen_items,
    'hi-IN'
  );
  assert.equal(q5Precedence.intent, 'CHECK_DOUBLE_DOSE');
  assert.equal(q5Precedence.matchedItem?.brand_name, 'Tab Glycomet');

  const q6Noise = normalizeVoiceQuery('  ', janyaRx.regimen_items, 'hi-IN');
  assert.equal(q6Noise.intent, 'NOISE_OR_EMPTY');
  console.log('PASS Test 6: Vernacular intent normalizer (Romanized, Devanagari, Telugu, precedence & noise)');

  console.log('\nALL 6 PHASE 2 ENGINE TESTS PASSED!');
} finally {
  db.prepare('DELETE FROM dose_logs WHERE id > ?').run(initialMaxDoseLogId);
  db.prepare('DELETE FROM audit_events WHERE id > ?').run(initialMaxAuditEventId);
}
