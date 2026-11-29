import { Router } from 'express';
import {
  createApiKeyRecord,
  listApiKeyRecords,
  revokeApiKeyById,
} from '../db/queries.js';
import {
  generateDawaVaniApiKey,
  hashApiKey,
} from '../utils/config.js';

const router = Router();

router.get('/', (_req, res, next) => {
  try {
    const keys = listApiKeyRecords();
    res.json({ ok: true, keys });
  } catch (error) {
    next(error);
  }
});

router.post('/', (req, res, next) => {
  try {
    const label = req.body?.label || 'DawaVani Local Key';
    const rawKey = generateDawaVaniApiKey();
    const keyHash = hashApiKey(rawKey);
    const keyPrefix = `${rawKey.slice(0, 12)}...`;
    const keyRecord = createApiKeyRecord({ keyPrefix, keyHash, label });

    res.status(201).json({
      ok: true,
      apiKey: rawKey,
      keyRecord,
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ ok: false, error: 'Invalid key ID' });
    }
    const revoked = revokeApiKeyById(Number(req.params.id));
    if (!revoked) {
      return res.status(404).json({ ok: false, error: 'Active key not found' });
    }
    res.json({ ok: true, revokedId: Number(req.params.id) });
  } catch (error) {
    next(error);
  }
});

export default router;
