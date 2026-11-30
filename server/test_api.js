import assert from 'node:assert/strict';
import { app } from './index.js';
import { getDb } from './db/database.js';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const TELUGU_REGEX = /[\u0C00-\u0C7F]/;

const server = app.listen(0);
const createdPrescriptionIds = [];
let createdKeyId = null;

try {
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  // 1) GET /api/health
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.ok(['local', 'live-voice', 'live-ai', 'live-ai-voice'].includes(health.mode));
  assert.equal(typeof health.hasSarvamKey, 'boolean');
  assert.equal(typeof health.hasGeminiKey, 'boolean');
  assert.equal(health.authProvider, 'dawavani');
  console.log(`PASS 1: GET /api/health -> ${health.mode} mode with dawavani auth`);

  // 2) GET /api/prescriptions/samples & GET /api/prescriptions/:id
  const samplesRes = await fetch(`${baseUrl}/api/prescriptions/samples`);
  assert.equal(samplesRes.status, 200);
  const samplesData = await samplesRes.json();
  assert.equal(samplesData.count, 3);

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
  assert.equal(cityRx.pending_items.length, 0);

  const singleRes = await fetch(`${baseUrl}/api/prescriptions/${apolloRx.id}`);
  assert.equal(singleRes.status, 200);
  console.log('PASS 2: GET /samples & GET /:id with pending_items');

  // 3) Protected endpoint without X-API-Key -> 401; then create own dwv_... key
  const unauthRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'Ye peeli goli khali pet leni hai?',
      language: 'hi-IN',
    }),
  });
  assert.equal(unauthRes.status, 401);
  const unauthData = await unauthRes.json();
  assert.equal(unauthData.errorCode, 'DAWAVANI_API_KEY_REQUIRED');

  const keyRes = await fetch(`${baseUrl}/api/keys`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label: 'Test Suite Key' }),
  });
  assert.equal(keyRes.status, 201);
  const keyData = await keyRes.json();
  assert.ok(keyData.apiKey.startsWith('dwv_'));
  createdKeyId = keyData.keyRecord.id;
  const authHeaders = {
    'Content-Type': 'application/json',
    'X-API-Key': keyData.apiKey,
  };

  const listKeysRes = await fetch(`${baseUrl}/api/keys`);
  const listKeysData = await listKeysRes.json();
  assert.ok(listKeysData.keys.some((k) => k.id === createdKeyId));
  console.log('PASS 3: DawaVani API key enforcement (401 without key, 201 key generated)');

  // 4) POST /api/prescriptions/scan with local structured prescription items
  const localScanRes = await fetch(`${baseUrl}/api/prescriptions/scan`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      clinic_name: 'Local Test OPD',
      clinic_phone: '+91-40-99990000',
      language: 'hi-IN',
      items: [
        {
          brand_name: 'Tab Pan-D',
          salt_name: 'pantoprazole + domperidone',
          strength: '40mg',
          ocr_confidence: 95,
        },
        {
          brand_name: 'Tab Prednisolone',
          salt_name: 'prednisolone',
          strength: '10mg',
          ocr_confidence: 68,
        },
      ],
    }),
  });
  assert.equal(localScanRes.status, 200);
  const localScanData = await localScanRes.json();
  assert.equal(localScanData.ok, true);
  assert.equal(localScanData.prescription.regimen_items[0].timing_source, 'PHARMACOLOGY_FALLBACK');
  assert.equal(localScanData.prescription.regimen_items[1].status, 'NEEDS_VERIFICATION');
  assert.match(localScanData.spokenText, DEVANAGARI_REGEX);
  createdPrescriptionIds.push(localScanData.prescription.id);
  console.log('PASS 4: POST /api/prescriptions/scan local structured evaluation');

  // 5) POST /api/prescriptions/verify-strip (fixture + custom foilText + mismatch)
  const matchRes = await fetch(`${baseUrl}/api/prescriptions/verify-strip`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      foilText: 'Brufen 400 (Ibuprofen IP 400mg)',
      language: 'hi-IN',
    }),
  });
  assert.equal(matchRes.status, 200);
  const matchData = await matchRes.json();
  assert.equal(matchData.action, 'STRIP_MATCH');
  assert.match(matchData.spokenText, DEVANAGARI_REGEX);

  const mismatchRes = await fetch(`${baseUrl}/api/prescriptions/verify-strip`, {
    method: 'POST',
    headers: authHeaders,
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
  console.log('PASS 5: POST /api/prescriptions/verify-strip custom foilText & mismatch');

  // 6) POST /api/voice/query food guidance in hi-IN
  const voiceFoodRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: authHeaders,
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
  assert.ok(['sarvam', 'browser'].includes(voiceFood.ttsFallback));
  assert.match(voiceFood.spokenText, DEVANAGARI_REGEX);
  console.log('PASS 6: POST /api/voice/query CHECK_FOOD -> FOOD_GUIDANCE');

  // 7) POST /api/doses/log twice on Apollo Tab Glycomet + voice double-dose check
  const glycometItem = apolloRx.regimen_items.find((i) =>
    i.brand_name.toLowerCase().includes('glycomet')
  );
  assert.ok(glycometItem);

  const log1Res = await fetch(`${baseUrl}/api/doses/log`, {
    method: 'POST',
    headers: authHeaders,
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
    headers: authHeaders,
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
    headers: authHeaders,
    body: JSON.stringify({
      prescriptionId: apolloRx.id,
      transcript: 'Subah ki sugar goli dobara le loon?',
      language: 'hi-IN',
    }),
  });
  assert.equal(voiceDoubleRes.status, 200);
  const voiceDouble = await voiceDoubleRes.json();
  assert.equal(voiceDouble.actionType, 'BLOCK_DOUBLE_DOSE');
  console.log('PASS 7: POST /api/doses/log double-dose lockout & voice verification');

  // 8) City Care blurry steroid + noise retry + reset
  const cityVoiceRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: authHeaders,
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

  const noiseRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      prescriptionId: cityRx.id,
      transcript: ' ',
      language: 'hi-IN',
    }),
  });
  assert.equal(noiseRes.status, 200);
  const noiseData = await noiseRes.json();
  assert.equal(noiseData.actionType, 'NOISE_RETRY');

  for (const rxId of [apolloRx.id, cityRx.id]) {
    const resetRes = await fetch(`${baseUrl}/api/doses/reset`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ prescriptionId: rxId }),
    });
    assert.equal(resetRes.status, 200);
  }
  console.log('PASS 8: City Care refusal, NOISE_RETRY & reset');

  // 9) Revoke API key and verify 401 afterward
  const delRes = await fetch(`${baseUrl}/api/keys/${createdKeyId}`, {
    method: 'DELETE',
  });
  assert.equal(delRes.status, 200);

  const revokedTry = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'Ye peeli goli khali pet leni hai?',
      language: 'hi-IN',
    }),
  });
  assert.equal(revokedTry.status, 401);
  console.log('PASS 9: Key revocation blocks subsequent requests (401)');

  console.log('\nALL 9 LOCAL + API-KEY INTEGRATION TESTS PASSED!');
} finally {
  const db = getDb();
  for (const rxId of createdPrescriptionIds) {
    db.prepare('DELETE FROM prescriptions WHERE id = ?').run(rxId);
  }
  if (createdKeyId) {
    db.prepare('DELETE FROM api_keys WHERE id = ?').run(createdKeyId);
  }
  server.close();
}
