import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';

import { initDatabase } from './db/database.js';
import healthRouter from './routes/health.js';
import keysRouter from './routes/keys.js';
import prescriptionsRouter from './routes/prescriptions.js';
import voiceRouter from './routes/voice.js';
import dosesRouter from './routes/doses.js';
import ttsRouter from './routes/tts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/keys', keysRouter);
app.use('/api/prescriptions', prescriptionsRouter);
app.use('/api/voice', voiceRouter);
app.use('/api/doses', dosesRouter);
app.use('/api/tts', ttsRouter);

const publicDir = path.resolve(__dirname, 'public');
const indexHtmlPath = path.join(publicDir, 'index.html');
if (fs.existsSync(indexHtmlPath)) {
  app.use(express.static(publicDir));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(indexHtmlPath);
    }
    return next();
  });
}

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Invalid file upload',
      code: err.code,
    });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      ok: false,
      error: 'Malformed JSON request body',
    });
  }
  console.error('Server error:', err);
  return res.status(500).json({ ok: false, error: 'Internal server error' });
});

const isMainModule =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DawaVani server listening on http://0.0.0.0:${PORT}`);
  });
}

export { app };
export default app;
