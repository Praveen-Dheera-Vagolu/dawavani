import assert from 'node:assert/strict';
import { app } from './index.js';
import { getDb } from './db/database.js';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const TELUGU_REGEX = /[\u0C00-\u0C7F]/;

const server = app.listen(0);
const createdPrescriptionIds = [];

try {
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const jsonHeaders = { 'Content-Type': 'application/json' };

  // 1) GET /api/health
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.ok(['demo', 'live-ocr'].includes(health.mode));
  assert.equal(health.ttsEngine, 'edge-tts-neural');
  assert.equal(typeof health.hasGeminiKey, 'boolean');
  console.log(`PASS 1: GET /api/health -> ${health.mode} mode (${health.ttsEngine})`);

  // 2) GET /api/prescriptions/samples & GET /api/prescriptions/:id
  const samplesRes = await fetch(`${baseUrl}/api/prescriptions/samples`);
  assert.equal(samplesRes.status, 200);
  const samplesData = await samplesRes.json();
  assert.equal(samplesData.count, 2);

  const janyaRx = samplesData.prescriptions.find(
    (p) => p.sample_key === 'sample_janya_opd'
  );
  const apolloRx = samplesData.prescriptions.find(
    (p) => p.sample_key === 'sample_apollo_chronic'
  );
  assert.ok(janyaRx && apolloRx);
  assert.equal(janyaRx.pending_items.length, 2);
  assert.equal(apolloRx.pending_items.length, 1);

  const singleRes = await fetch(`${baseUrl}/api/prescriptions/${apolloRx.id}`);
  assert.equal(singleRes.status, 200);
  console.log('PASS 2: GET /samples (2 samples) & GET /:id with pending_items');

  // 3) POST /api/tts neural voice or graceful browser fallback
  const ttsRes = await fetch(`${baseUrl}/api/tts`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      text: 'नमस्ते अम्मा, यह दवाई नाश्ते से पहले लें।',
      language: 'hi-IN',
    }),
  });
  assert.equal(ttsRes.status, 200);
  const ttsData = await ttsRes.json();
  assert.equal(ttsData.ok, true);
  assert.equal(ttsData.voice, 'hi-IN-SwaraNeural');
  assert.ok(['edge-tts', 'browser'].includes(ttsData.ttsFallback));
  console.log(`PASS 3: POST /api/tts -> ${ttsData.voice} (${ttsData.ttsFallback})`);

  // 4) POST /api/prescriptions/scan (structured + graceful zero-key image upload)
  const localScanRes = await fetch(`${baseUrl}/api/prescriptions/scan`, {
    method: 'POST',
    headers: jsonHeaders,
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

  const prevGeminiKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  const form = new FormData();
  form.append('image', new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }), 'rx.jpg');
  form.append('language', 'en-IN');
  const noKeyUploadRes = await fetch(`${baseUrl}/api/prescriptions/scan`, {
    method: 'POST',
    body: form,
  });
  process.env.GEMINI_API_KEY = prevGeminiKey ?? '';
  assert.equal(noKeyUploadRes.status, 200);
  const noKeyUpload = await noKeyUploadRes.json();
  assert.equal(noKeyUpload.ok, false);
  assert.equal(noKeyUpload.keyMissing, true);
  console.log('PASS 4: POST /api/prescriptions/scan structured & zero-key image handling');

  // 5) POST /api/prescriptions/verify-strip
  const matchRes = await fetch(`${baseUrl}/api/prescriptions/verify-strip`, {
    method: 'POST',
    headers: jsonHeaders,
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
    headers: jsonHeaders,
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
  console.log('PASS 5: POST /api/prescriptions/verify-strip match & mismatch');

  // 6) POST /api/voice/query food guidance in hi-IN & Indian English
  const voiceFoodRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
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
  assert.ok(['edge-tts', 'browser'].includes(voiceFood.ttsFallback));
  assert.match(voiceFood.spokenText, DEVANAGARI_REGEX);

  const voiceEnRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'When should I take Pan-D?',
      language: 'en-IN',
    }),
  });
  assert.equal(voiceEnRes.status, 200);
  const voiceEn = await voiceEnRes.json();
  assert.equal(voiceEn.actionType, 'TIMING_GUIDANCE');
  console.log('PASS 6: POST /api/voice/query Hindi & Indian English guidance');

  // 7) POST /api/doses/log twice on Apollo Tab Glycomet + voice double-dose check
  const glycometItem = apolloRx.regimen_items.find((i) =>
    i.brand_name.toLowerCase().includes('glycomet')
  );
  assert.ok(glycometItem);

  const log1Res = await fetch(`${baseUrl}/api/doses/log`, {
    method: 'POST',
    headers: jsonHeaders,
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
    headers: jsonHeaders,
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
    headers: jsonHeaders,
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

  // 8) Apollo blurry steroid refusal + noise retry + reset
  const predVoiceRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      prescriptionId: apolloRx.id,
      transcript: 'ఈ వాపు మాత్ర ఎప్పుడు వేసుకోవాలి?',
      language: 'te-IN',
    }),
  });
  assert.equal(predVoiceRes.status, 200);
  const predVoice = await predVoiceRes.json();
  assert.equal(predVoice.actionType, 'CALL_CLINIC');
  assert.equal(predVoice.clinicPhone, '+91-40-23456789');
  assert.match(predVoice.spokenText, TELUGU_REGEX);

  const noiseRes = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      prescriptionId: apolloRx.id,
      transcript: ' ',
      language: 'hi-IN',
    }),
  });
  assert.equal(noiseRes.status, 200);
  const noiseData = await noiseRes.json();
  assert.equal(noiseData.actionType, 'NOISE_RETRY');

  for (const rxId of [janyaRx.id, apolloRx.id]) {
    const resetRes = await fetch(`${baseUrl}/api/doses/reset`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ prescriptionId: rxId }),
    });
    assert.equal(resetRes.status, 200);
  }
  console.log('PASS 8: Apollo Prednisolone refusal, NOISE_RETRY & reset');

  // 9) Multi-turn color switching & contextual follow-ups (4+ conversation turns)
  const turn1Res = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'Yellow',
      language: 'en-IN',
    }),
  });
  assert.equal(turn1Res.status, 200);
  const turn1 = await turn1Res.json();
  assert.equal(turn1.actionType, 'MEDICINE_OVERVIEW');
  assert.equal(turn1.matchedItem?.brand_name, 'Tab Pan-D');

  const turn2Res = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'Should I take it on an empty stomach?',
      language: 'en-IN',
      activeItemId: turn1.activeItemId,
    }),
  });
  assert.equal(turn2Res.status, 200);
  const turn2 = await turn2Res.json();
  assert.equal(turn2.actionType, 'FOOD_GUIDANCE');
  assert.equal(turn2.matchedItem?.brand_name, 'Tab Pan-D');
  assert.notEqual(turn2.spokenText, turn1.spokenText);

  const turn3Res = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'Pink',
      language: 'en-IN',
      activeItemId: turn2.activeItemId,
    }),
  });
  assert.equal(turn3Res.status, 200);
  const turn3 = await turn3Res.json();
  assert.equal(turn3.actionType, 'MEDICINE_OVERVIEW');
  assert.equal(turn3.matchedItem?.brand_name, 'Tab Ibuprofen');
  assert.notEqual(turn3.spokenText, turn1.spokenText);

  const turn4Res = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'I took it',
      language: 'en-IN',
      activeItemId: turn3.activeItemId,
    }),
  });
  assert.equal(turn4Res.status, 200);
  const turn4 = await turn4Res.json();
  assert.equal(turn4.actionType, 'DOSE_LOGGED');
  assert.equal(turn4.matchedItem?.brand_name, 'Tab Ibuprofen');

  const turn5Res = await fetch(`${baseUrl}/api/voice/query`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      prescriptionId: janyaRx.id,
      transcript: 'Can I take it again?',
      language: 'en-IN',
      activeItemId: turn4.activeItemId,
    }),
  });
  assert.equal(turn5Res.status, 200);
  const turn5 = await turn5Res.json();
  assert.equal(turn5.actionType, 'BLOCK_DOUBLE_DOSE');
  assert.equal(turn5.matchedItem?.brand_name, 'Tab Ibuprofen');

  await fetch(`${baseUrl}/api/doses/reset`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ prescriptionId: janyaRx.id }),
  });
  console.log('PASS 9: Multi-turn color switching & contextual conversation (5 turns)');

  console.log('\nALL 9 ROUND-2 INTEGRATION TESTS PASSED!');
} finally {
  const db = getDb();
  for (const rxId of createdPrescriptionIds) {
    db.prepare('DELETE FROM prescriptions WHERE id = ?').run(rxId);
  }
  server.close();
}
