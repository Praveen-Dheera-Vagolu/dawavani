const API_KEY_STORAGE_KEY = 'dawavani_api_key_v1';

export function getStoredApiKey() {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredApiKey(rawKey) {
  try {
    if (rawKey) {
      localStorage.setItem(API_KEY_STORAGE_KEY, String(rawKey).trim());
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredApiKey() {
  try {
    localStorage.removeItem(API_KEY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function buildAuthHeaders(extraHeaders = {}) {
  const key = getStoredApiKey();
  return key ? { 'X-API-Key': key, ...extraHeaders } : { ...extraHeaders };
}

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

export async function fetchApiKeys() {
  const res = await fetch('/api/keys');
  const data = await parseJsonSafe(res);
  return data.keys || [];
}

export async function createApiKey(label = 'DawaVani Local Kiosk') {
  const res = await fetch('/api/keys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label }),
  });
  return parseJsonSafe(res);
}

export async function revokeApiKey(id) {
  const res = await fetch(`/api/keys/${id}`, {
    method: 'DELETE',
  });
  return parseJsonSafe(res);
}

export async function ensureDawaVaniKey() {
  const existing = getStoredApiKey();
  if (existing && existing.startsWith('dwv_') && existing.length >= 20) {
    return existing;
  }
  const created = await createApiKey('Kiosk Browser Key');
  if (created?.apiKey) {
    setStoredApiKey(created.apiKey);
    return created.apiKey;
  }
  return '';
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
    formData.append('clinic_name', clinicName || 'Local OPD Clinic');
    formData.append('clinic_phone', clinicPhone || '');
    formData.append('language', language);
    formData.append('items', JSON.stringify(items));

    const res = await fetch('/api/prescriptions/scan', {
      method: 'POST',
      headers: buildAuthHeaders(),
      body: formData,
    });
    return parseJsonSafe(res);
  }

  const res = await fetch('/api/prescriptions/scan', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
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
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ sampleKey, language }),
  });
  return parseJsonSafe(res);
}

export async function logDose(prescriptionId, regimenItemId, mealWindow, language = 'hi-IN') {
  const res = await fetch('/api/doses/log', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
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
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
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
    headers: buildAuthHeaders(),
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
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      transcript,
      prescriptionId,
      language,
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
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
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
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      demoFixture,
      prescriptionId,
      language,
    }),
  });
  return parseJsonSafe(res);
}
