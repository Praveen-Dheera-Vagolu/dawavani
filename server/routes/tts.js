import { Router } from 'express';
import { synthesizeSpeech } from '../services/edgeTtsService.js';

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    const text = String(req.body?.text || '').trim();
    const language = req.body?.language || 'hi-IN';

    if (!text) {
      return res.status(400).json({ ok: false, error: 'Text is required for TTS synthesis.' });
    }

    const tts = await synthesizeSpeech(text, language);
    return res.json({
      ok: true,
      spokenText: text,
      voice: tts.voice,
      audioBase64: tts.audioBase64,
      audioMimeType: tts.audioMimeType,
      ttsFallback: tts.audioBase64 ? 'edge-tts' : 'browser',
    });
  } catch (error) {
    next(error);
  }
});

export default router;
