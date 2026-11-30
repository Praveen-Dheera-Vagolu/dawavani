import { Router } from 'express';
import { getRuntimeConfig } from '../utils/config.js';

const router = Router();

router.get('/', (_req, res) => {
  const { mode, authProvider, hasSarvamKey, hasGeminiKey, hasEnvMasterKey } =
    getRuntimeConfig();

  res.json({
    status: 'ok',
    mode,
    authProvider,
    hasSarvamKey,
    hasGeminiKey,
    hasEnvMasterKey,
    timestamp: new Date().toISOString(),
  });
});

export default router;
