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

export async function requestTtsAudio(text, language = 'hi-IN') {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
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

export async function submitLocalPrescription({
  clinicName,
  clinicPhone,
  items,
  imageBlob,
  language = 'hi-IN',
}) {
  if (imageBlob) {
    const formData = new FormData();
    formData.append('image', imageBlob, 'redacted-prescription.jpg');
    if (clinicName) formData.append('clinic_name', clinicName);
    if (clinicPhone) formData.append('clinic_phone', clinicPhone);
    formData.append('language', language);
    if (Array.isArray(items) && items.length > 0) {
      formData.append('items', JSON.stringify(items));
    }

    const res = await fetch('/api/prescriptions/scan', {
      method: 'POST',
      body: formData,
    });
    return parseJsonSafe(res);
  }

  const res = await fetch('/api/prescriptions/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clinic_name: clinicName || 'Local OPD Clinic',
      clinic_phone: clinicPhone || '',
      language,
      items,
    }),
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
  language = 'hi-IN',
  { selectedItemId = null, activeItemId = null, pendingIntent = null } = {}
) {
  const filename = audioBlob?.type?.includes('mp4') ? 'audio.mp4' : 'audio.webm';
  const formData = new FormData();
  formData.append('audio', audioBlob, filename);
  formData.append('prescriptionId', String(prescriptionId));
  formData.append('language', language);
  if (selectedItemId) formData.append('selectedItemId', String(selectedItemId));
  if (activeItemId) formData.append('activeItemId', String(activeItemId));
  if (pendingIntent) formData.append('pendingIntent', String(pendingIntent));

  const res = await fetch('/api/voice/query', {
    method: 'POST',
    body: formData,
  });
  return parseJsonSafe(res);
}

export async function sendVoiceTextQuery(
  transcript,
  prescriptionId,
  language = 'hi-IN',
  { selectedItemId = null, activeItemId = null, pendingIntent = null } = {}
) {
  const res = await fetch('/api/voice/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      prescriptionId,
      language,
      ...(selectedItemId ? { selectedItemId } : {}),
      ...(activeItemId ? { activeItemId } : {}),
      ...(pendingIntent ? { pendingIntent } : {}),
    }),
  });
  return parseJsonSafe(res);
}

export async function verifyStripText({
  foilText,
  prescriptionId,
  language = 'hi-IN',
}) {
  const res = await fetch('/api/prescriptions/verify-strip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      foilText,
      prescriptionId,
      language,
    }),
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
