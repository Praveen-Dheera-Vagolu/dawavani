import { Router } from 'express';
import { getRuntimeConfig } from '../utils/config.js';

const router = Router();

router.get('/', (_req, res) => {
  const { mode, ttsEngine, hasGeminiKey, hasSarvamKey } = getRuntimeConfig();

  res.json({
    status: 'ok',
    mode,
    ttsEngine,
    hasGeminiKey,
    hasSarvamKey,
    timestamp: new Date().toISOString(),
  });
});

export default router;
