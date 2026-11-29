async function parseJsonSafe(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch('/api/health');
  return parseJsonSafe(res);
}

export async function fetchSamplePrescriptions() {
  const res = await fetch('/api/prescriptions/samples');
  const data = await parseJsonSafe(res);
  return Array.isArray(data) ? data : data.prescriptions || [];
}

export async function fetchPrescriptionById(id) {
  const res = await fetch(`/api/prescriptions/${id}`);
  const data = await parseJsonSafe(res);
  return data.prescription || data;
}

export async function scanPrescriptionImage(imageBlob, language = 'hi-IN') {
  const formData = new FormData();
  formData.append('image', imageBlob, 'redacted-prescription.jpg');
  formData.append('language', language);

  const res = await fetch('/api/prescriptions/scan', {
    method: 'POST',
    body: formData,
  });
  return parseJsonSafe(res);
}

export async function selectSamplePrescription(sampleKey, language = 'hi-IN') {
  const res = await fetch('/api/prescriptions/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sampleKey, language }),
  });
  return parseJsonSafe(res);
}

export async function logDose(prescriptionId, regimenItemId, mealWindow, language = 'hi-IN') {
  const res = await fetch('/api/doses/log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId,
      regimenItemId,
      mealWindow,
      language,
    }),
  });
  return parseJsonSafe(res);
}

export async function fetchAuditEvents(prescriptionId) {
  const res = await fetch(`/api/doses/audit/${prescriptionId}`);
  const data = await parseJsonSafe(res);
  return Array.isArray(data) ? data : data.events || [];
}

export async function resetPrescriptionDoses(prescriptionId) {
  const res = await fetch('/api/doses/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prescriptionId }),
  });
  return parseJsonSafe(res);
}

export async function sendVoiceAudioQuery(
  audioBlob,
  prescriptionId,
  language = 'hi-IN'
) {
  const filename = audioBlob?.type?.includes('mp4') ? 'audio.mp4' : 'audio.webm';
  const formData = new FormData();
  formData.append('audio', audioBlob, filename);
  formData.append('prescriptionId', String(prescriptionId));
  formData.append('language', language);

  const res = await fetch('/api/voice/query', {
    method: 'POST',
    body: formData,
  });
  return parseJsonSafe(res);
}

export async function sendVoiceTextQuery(
  transcript,
  prescriptionId,
  language = 'hi-IN'
) {
  const res = await fetch('/api/voice/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      prescriptionId,
      language,
    }),
  });
  return parseJsonSafe(res);
}

export async function verifyStripImage(
  imageBlob,
  prescriptionId,
  language = 'hi-IN'
) {
  const formData = new FormData();
  formData.append('image', imageBlob, 'blister-strip.jpg');
  formData.append('prescriptionId', String(prescriptionId));
  formData.append('language', language);

  const res = await fetch('/api/prescriptions/verify-strip', {
    method: 'POST',
    body: formData,
  });
  return parseJsonSafe(res);
}

export async function verifyStripFixture(
  demoFixture,
  prescriptionId,
  language = 'hi-IN'
) {
  const res = await fetch('/api/prescriptions/verify-strip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      demoFixture,
      prescriptionId,
      language,
    }),
  });
  return parseJsonSafe(res);
}
