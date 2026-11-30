import crypto from 'node:crypto';

/**
 * Validates a DawaVani API key format (must start with dwv_ and be >= 20 chars).
 */
export function isValidDawaVaniKeyFormat(val) {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  return trimmed.startsWith('dwv_') && trimmed.length >= 20;
}

/**
 * Validates a configured third-party key (e.g. SARVAM_API_KEY).
 */
export function isValidExternalKey(val) {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length < 10) return false;
  const lower = trimmed.toLowerCase();
  return !lower.startsWith('your_') && !lower.includes('placeholder');
}

/**
 * Hashes a raw API key using SHA-256 for safe SQLite lookup.
 */
export function hashApiKey(rawKey) {
  return crypto.createHash('sha256').update(String(rawKey)).digest('hex');
}

/**
 * Generates a new cryptographically secure DawaVani API key (dwv_...).
 */
export function generateDawaVaniApiKey() {
  const randomHex = crypto.randomBytes(20).toString('hex');
  return `dwv_${randomHex}`;
}

/**
 * Returns runtime configuration combining local DawaVani auth, Sarvam voice, and Gemini AI.
 */
export function getRuntimeConfig() {
  const envMasterKey = (process.env.DAWAVANI_API_KEY || '').trim();
  const hasSarvamKey = isValidExternalKey(process.env.SARVAM_API_KEY);
  const hasGeminiKey = isValidExternalKey(process.env.GEMINI_API_KEY);

  let mode = 'local';
  if (hasSarvamKey && hasGeminiKey) {
    mode = 'live-ai-voice';
  } else if (hasSarvamKey) {
    mode = 'live-voice';
  } else if (hasGeminiKey) {
    mode = 'live-ai';
  }

  return {
    mode,
    authProvider: 'dawavani',
    hasSarvamKey,
    hasGeminiKey,
    hasEnvMasterKey: isValidDawaVaniKeyFormat(envMasterKey),
  };
}
