import assert from 'node:assert/strict';
import { app } from './index.js';
import { getDb } from './db/database.js';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const TELUGU_REGEX = /[\u0C00-\u0C7F]/;

const server = app.listen(0);

try {
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  // 1) GET /api/health
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.mode, 'demo');
  assert.equal(health.hasGeminiKey, false);
  assert.equal(health.hasSarvamKey, false);
  console.log('PASS 1: GET /api/health -> demo mode with zero keys');

  // 2) GET /api/prescriptions/samples & GET /api/prescriptions/:id
  const samplesRes = await fetch(`${baseUrl}/api/prescriptions/samples`);
  assert.equal(samplesRes.status, 200);
  const samplesData = await samplesRes.json();
  assert.equal(samplesData.count, 3);
  assert.equal(samplesData.prescriptions.length, 3);

  const janyaRx = samplesData.prescriptions.find(
    (p) => p.sample_key === 'sample_janya_opd'
  );
  const apolloRx = samplesData.prescriptions.find(
    (p) => p.sample_key === 'sample_apollo_chronic'
  );
  const cityRx = samplesData.prescriptions.find(
    (p) => p.sample_key === 'sample_city_highrisk'
  );
  assert.ok(janyaRx && apolloRx && cityRx);
  assert.ok(Array.isArray(janyaRx.pending_items));
  assert.ok(Array.isArray(apolloRx.pending_items));
  assert.ok(Array.isArray(cityRx.pending_items));
  assert.equal(
    cityRx.pending_items.length,
    0,
    'NEEDS_VERIFICATION steroid must be excluded from pending_items'
  );

  const singleRes = await fetch(`${baseUrl}/api/prescriptions/${apolloRx.id}`);
  assert.equal(singleRes.status, 200);
  const singleData = await singleRes.json();
  assert.equal(singleData.prescription.id, apolloRx.id);
  assert.ok(Array.isArray(singleData.prescription.pending_items));
  console.log('PASS 2: GET /samples & GET /:id with pending_items computation');

  // 3) POST /api/prescriptions/scan with dummy multipart image (no Gemini key)
  const scanForm = new FormData();
  scanForm.append(
    'image',
    new Blob([Buffer.from('dummy-jpeg-bytes')], { type: 'image/jpeg' }),
    'rx.jpg'
  );
  const scanRes = await fetch(`${baseUrl}/api/prescriptions/scan`, {
    method: 'POST',
    body: scanForm,
  });
  assert.equal(scanRes.status, 200);
  const scanData = await scanRes.json();
  assert.equal(scanData.keyMissing, true);
  assert.equal(scanData.errorCode, 'GEMINI_KEY_NOT_SET');
  console.log('PASS 3: POST /api/prescriptions/scan zero-key graceful response');

  // 4) POST /api/prescriptions/verify-strip (correct_brufen hi-IN & wrong_glizid te-IN)
  const matchRes = await fetch(`${baseUrl}/api/prescriptions/verify-strip`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      demoFixture: 'correct_brufen',
      language: 'hi-IN',
    }),
  });
  assert.equal(matchRes.status, 200);
  const matchData = await matchRes.json();
  assert.equal(matchData.action, 'STRIP_MATCH');
  assert.match(matchData.spokenText, DEVANAGARI_REGEX);

  const mismatchRes = await fetch(`${baseUrl}/api/prescriptions/verify-strip`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: apolloRx.id,
      demoFixture: 'wrong_glizid',
      language: 'te-IN',
    }),
  });
  assert.equal(mismatchRes.status, 200);
  const mismatchData = await mismatchRes.json();
  assert.equal(mismatchData.action, 'STRIP_MISMATCH_ALERT');
  assert.match(mismatchData.spokenText, TELUGU_REGEX);
  console.log('PASS 4: POST /api/prescriptions/verify-strip match (HI) & mismatch (TE)');

  // 5) POST /api/voice/query food guidance in hi-IN
  const voiceFoodRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'Ye peeli goli khali pet leni hai?',
      language: 'hi-IN',
    }),
  });
  assert.equal(voiceFoodRes.status, 200);
  const voiceFood = await voiceFoodRes.json();
  assert.equal(voiceFood.intent, 'CHECK_FOOD');
  assert.equal(voiceFood.actionType, 'FOOD_GUIDANCE');
  assert.equal(voiceFood.matchedItem?.brand_name, 'Tab Pan-D');
  assert.equal(voiceFood.ttsFallback, 'browser');
  assert.match(voiceFood.spokenText, DEVANAGARI_REGEX);
  console.log('PASS 5: POST /api/voice/query CHECK_FOOD -> FOOD_GUIDANCE (Devanagari)');

  // 6) POST /api/doses/log twice on Apollo Tab Glycomet + voice double-dose check
  const glycometItem = apolloRx.regimen_items.find((i) =>
    i.brand_name.toLowerCase().includes('glycomet')
  );
  assert.ok(glycometItem);

  const log1Res = await fetch(`${baseUrl}/api/doses/log`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: apolloRx.id,
      regimenItemId: glycometItem.id,
      language: 'hi-IN',
    }),
  });
  assert.equal(log1Res.status, 200);
  const log1 = await log1Res.json();
  assert.equal(log1.action, 'DOSE_LOGGED');

  const log2Res = await fetch(`${baseUrl}/api/doses/log`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: apolloRx.id,
      regimenItemId: glycometItem.id,
      language: 'hi-IN',
    }),
  });
  assert.equal(log2Res.status, 200);
  const log2 = await log2Res.json();
  assert.equal(log2.action, 'BLOCK_DOUBLE_DOSE');
  assert.match(log2.spokenText, DEVANAGARI_REGEX);

  const voiceDoubleRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: apolloRx.id,
      transcript: 'Subah ki sugar goli dobara le loon?',
      language: 'hi-IN',
    }),
  });
  assert.equal(voiceDoubleRes.status, 200);
  const voiceDouble = await voiceDoubleRes.json();
  assert.equal(voiceDouble.actionType, 'BLOCK_DOUBLE_DOSE');
  assert.match(voiceDouble.spokenText, DEVANAGARI_REGEX);
  console.log('PASS 6: POST /api/doses/log double-dose lockout & voice verification');

  // 7) POST /api/voice/query on City Care blurry steroid Rx (te-IN) -> CALL_CLINIC
  const cityVoiceRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: cityRx.id,
      transcript: 'Ye goli kab leni hai?',
      language: 'te-IN',
    }),
  });
  assert.equal(cityVoiceRes.status, 200);
  const cityVoice = await cityVoiceRes.json();
  assert.equal(cityVoice.actionType, 'CALL_CLINIC');
  assert.equal(cityVoice.clinicPhone, '+91-40-23456789');
  assert.match(cityVoice.spokenText, TELUGU_REGEX);
  console.log('PASS 7: POST /api/voice/query blurry steroid -> CALL_CLINIC (Telugu)');

  // 8) POST /api/voice/query with empty transcript " " -> NOISE_RETRY + audit check
  const noiseRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: cityRx.id,
      transcript: ' ',
      language: 'hi-IN',
    }),
  });
  assert.equal(noiseRes.status, 200);
  const noiseData = await noiseRes.json();
  assert.equal(noiseData.actionType, 'NOISE_RETRY');

  const auditRes = await fetch(`${baseUrl}/api/doses/audit/${cityRx.id}`);
  assert.equal(auditRes.status, 200);
  const auditData = await auditRes.json();
  assert.ok(
    auditData.events.some((e) => e.event_type === 'LOW_CONFIDENCE_REFUSAL')
  );
  assert.ok(auditData.events.some((e) => e.event_type === 'NOISE_RETRY'));
  console.log('PASS 8: Empty transcript NOISE_RETRY & GET /api/doses/audit/:id');

  // 9) POST /api/doses/reset on Apollo & City Care prescriptions
  for (const rxId of [apolloRx.id, cityRx.id]) {
    const resetRes = await fetch(`${baseUrl}/api/doses/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prescriptionId: rxId }),
    });
    assert.equal(resetRes.status, 200);
    const resetData = await resetRes.json();
    assert.equal(resetData.ok, true);
  }

  const db = getDb();
  const remainingDoseLogs = db
    .prepare('SELECT COUNT(*) AS c FROM dose_logs')
    .get().c;
  const remainingApolloAudits = db
    .prepare('SELECT COUNT(*) AS c FROM audit_events WHERE prescription_id = ?')
    .get(apolloRx.id).c;
  const remainingCityAudits = db
    .prepare('SELECT COUNT(*) AS c FROM audit_events WHERE prescription_id = ?')
    .get(cityRx.id).c;

  assert.equal(remainingDoseLogs, 0);
  assert.equal(remainingApolloAudits, 0);
  assert.equal(remainingCityAudits, 0);
  console.log('PASS 9: POST /api/doses/reset cleared all test dose_logs & audit_events');

  console.log('\nALL 9 PHASE 3 API INTEGRATION TESTS PASSED!');
} finally {
  server.close();
}
