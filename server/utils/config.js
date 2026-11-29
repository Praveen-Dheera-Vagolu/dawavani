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
 * Returns local-only runtime configuration.
 */
export function getRuntimeConfig() {
  const envMasterKey = (process.env.DAWAVANI_API_KEY || '').trim();
  return {
    mode: 'local',
    authProvider: 'dawavani',
    hasEnvMasterKey: isValidDawaVaniKeyFormat(envMasterKey),
  };
}
