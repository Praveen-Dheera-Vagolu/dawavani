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

function matchesActiveKeyPrefix(rawKey, keyList = []) {
  if (!rawKey || !Array.isArray(keyList)) return false;
  return keyList.some((k) => {
    if (k.revoked_at || !k.key_prefix) return false;
    const prefix = String(k.key_prefix).replace('...', '');
    return prefix.length >= 6 && rawKey.startsWith(prefix);
  });
}

export async function ensureDawaVaniKey({ forceRefresh = false } = {}) {
  const existing = getStoredApiKey();
  if (!forceRefresh && existing && existing.startsWith('dwv_') && existing.length >= 20) {
    try {
      const serverKeys = await fetchApiKeys();
      if (matchesActiveKeyPrefix(existing, serverKeys)) {
        return existing;
      }
      clearStoredApiKey();
    } catch {
      return existing;
    }
  }
  const created = await createApiKey('Kiosk Browser Key');
  if (created?.apiKey) {
    setStoredApiKey(created.apiKey);
    return created.apiKey;
  }
  return '';
}

async function fetchWithAutoRefresh(url, buildOptions) {
  const hadStoredKey = Boolean(getStoredApiKey());
  const firstRes = await fetch(url, buildOptions());
  if (firstRes.status === 401 && hadStoredKey) {
    const refreshedKey = await ensureDawaVaniKey({ forceRefresh: true }).catch(() => '');
    if (refreshedKey) {
      const retryRes = await fetch(url, buildOptions());
      return parseJsonSafe(retryRes);
    }
  }
  return parseJsonSafe(firstRes);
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

    return fetchWithAutoRefresh('/api/prescriptions/scan', () => ({
      method: 'POST',
      headers: buildAuthHeaders(),
      body: formData,
    }));
  }

  return fetchWithAutoRefresh('/api/prescriptions/scan', () => ({
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      clinic_name: clinicName || 'Local OPD Clinic',
      clinic_phone: clinicPhone || '',
      language,
      items,
    }),
  }));
}

export async function selectSamplePrescription(sampleKey, language = 'hi-IN') {
  return fetchWithAutoRefresh('/api/prescriptions/scan', () => ({
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ sampleKey, language }),
  }));
}

export async function logDose(prescriptionId, regimenItemId, mealWindow, language = 'hi-IN') {
  return fetchWithAutoRefresh('/api/doses/log', () => ({
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      prescriptionId,
      regimenItemId,
      mealWindow,
      language,
    }),
  }));
}

export async function fetchAuditEvents(prescriptionId) {
  const res = await fetch(`/api/doses/audit/${prescriptionId}`);
  const data = await parseJsonSafe(res);
  return Array.isArray(data) ? data : data.events || [];
}

export async function resetPrescriptionDoses(prescriptionId) {
  return fetchWithAutoRefresh('/api/doses/reset', () => ({
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ prescriptionId }),
  }));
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

  return fetchWithAutoRefresh('/api/voice/query', () => ({
    method: 'POST',
    headers: buildAuthHeaders(),
    body: formData,
  }));
}

export async function sendVoiceTextQuery(
  transcript,
  prescriptionId,
  language = 'hi-IN'
) {
  return fetchWithAutoRefresh('/api/voice/query', () => ({
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      transcript,
      prescriptionId,
      language,
    }),
  }));
}

export async function verifyStripText({
  foilText,
  prescriptionId,
  language = 'hi-IN',
}) {
  return fetchWithAutoRefresh('/api/prescriptions/verify-strip', () => ({
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      foilText,
      prescriptionId,
      language,
    }),
  }));
}

export async function verifyStripFixture(
  demoFixture,
  prescriptionId,
  language = 'hi-IN'
) {
  return fetchWithAutoRefresh('/api/prescriptions/verify-strip', () => ({
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      demoFixture,
      prescriptionId,
      language,
    }),
  }));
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

  return fetchWithAutoRefresh('/api/prescriptions/verify-strip', () => ({
    method: 'POST',
    headers: buildAuthHeaders(),
    body: formData,
  }));
}
