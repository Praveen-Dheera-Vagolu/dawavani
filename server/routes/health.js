import { Router } from 'express';
import { getRuntimeConfig } from '../utils/config.js';

const router = Router();

router.get('/', (_req, res) => {
  const { mode, authProvider, hasEnvMasterKey } = getRuntimeConfig();

  res.json({
    status: 'ok',
    mode,
    authProvider,
    hasEnvMasterKey,
    timestamp: new Date().toISOString(),
  });
});

export default router;
