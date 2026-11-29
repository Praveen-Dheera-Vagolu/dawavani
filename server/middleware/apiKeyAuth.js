import crypto from 'node:crypto';
import {
  findActiveApiKeyByHash,
  touchApiKeyUsage,
} from '../db/queries.js';
import {
  hashApiKey,
  isValidDawaVaniKeyFormat,
} from '../utils/config.js';

export function extractApiKey(req) {
  const headerKey = req.headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

/**
 * Enforces DawaVani's own locally generated API key (dwv_...) on protected endpoints.
 */
export function requireDawaVaniKey(req, res, next) {
  const rawKey = extractApiKey(req);
  if (!isValidDawaVaniKeyFormat(rawKey)) {
    return res.status(401).json({
      ok: false,
      errorCode: 'DAWAVANI_API_KEY_REQUIRED',
      message:
        'Valid DawaVani API key (dwv_...) required. Generate one in API Key Manager.',
    });
  }

  const incomingHash = hashApiKey(rawKey);
  const envMaster = (process.env.DAWAVANI_API_KEY || '').trim();
  if (isValidDawaVaniKeyFormat(envMaster)) {
    const envHash = hashApiKey(envMaster);
    if (
      crypto.timingSafeEqual(
        Buffer.from(incomingHash, 'utf8'),
        Buffer.from(envHash, 'utf8')
      )
    ) {
      req.apiKey = { id: 0, key_prefix: `${envMaster.slice(0, 12)}...`, label: 'ENV Master Key' };
      return next();
    }
  }

  const record = findActiveApiKeyByHash(incomingHash);
  if (!record) {
    return res.status(401).json({
      ok: false,
      errorCode: 'DAWAVANI_API_KEY_INVALID',
      message: 'API key is invalid or revoked. Generate a fresh DawaVani key.',
    });
  }

  touchApiKeyUsage(record.id);
  req.apiKey = record;
  return next();
}
