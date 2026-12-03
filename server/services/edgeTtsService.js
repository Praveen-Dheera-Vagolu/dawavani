import { UniversalEdgeTTS } from 'edge-tts-universal';
import { getRuntimeConfig } from '../utils/config.js';
import { synthesizeSpeech as synthesizeSarvamSpeech } from './sarvamService.js';

const EDGE_TTS_TIMEOUT_MS = 2500;
const EDGE_TTS_COOLDOWN_MS = 5 * 60 * 1000;
let edgeTtsCooldownUntil = 0;

export function pickEdgeVoice(languageCode = 'hi-IN') {
  const lower = String(languageCode || 'hi-IN').toLowerCase();
  if (lower.startsWith('te')) return 'te-IN-ShrutiNeural';
  if (lower.startsWith('en')) return 'en-IN-NeerjaNeural';
  return 'hi-IN-SwaraNeural';
}

/**
 * Synthesizes natural Hindi, Telugu, or Indian English speech.
 * Uses Sarvam TTS when SARVAM_API_KEY is configured, otherwise tries zero-key
 * Microsoft Edge Neural voices with a fast 2.5s timeout + 5m circuit breaker so
 * cloud hosts (like Render) never hang for 10s when Edge TTS is unreachable.
 */
export async function synthesizeSpeech(text, languageCode = 'hi-IN') {
  const trimmed = String(text || '').trim();
  const voice = pickEdgeVoice(languageCode);

  if (!trimmed) {
    return {
      audioBase64: null,
      audioMimeType: null,
      voice,
    };
  }

  const { hasSarvamKey } = getRuntimeConfig();
  if (hasSarvamKey) {
    const sarvamRes = await synthesizeSarvamSpeech(trimmed, languageCode);
    if (sarvamRes?.audioBase64) {
      return {
        audioBase64: sarvamRes.audioBase64,
        audioMimeType: sarvamRes.audioMimeType || 'audio/mpeg',
        voice,
      };
    }
  }

  if (Date.now() < edgeTtsCooldownUntil) {
    return {
      audioBase64: null,
      audioMimeType: null,
      voice,
    };
  }

  let timeoutId = null;
  try {
    const tts = new UniversalEdgeTTS(trimmed.slice(0, 2400), voice, {
      rate: '-5%',
    });

    const result = await Promise.race([
      tts.synthesize(),
      new Promise((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error('Edge TTS synthesis timed out')),
          EDGE_TTS_TIMEOUT_MS
        );
      }),
    ]);

    const arrayBuffer = await result.audio.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);
    if (!audioBuffer || audioBuffer.length === 0) {
      throw new Error('Empty Edge TTS audio buffer');
    }

    edgeTtsCooldownUntil = 0;
    return {
      audioBase64: audioBuffer.toString('base64'),
      audioMimeType: 'audio/mpeg',
      voice,
    };
  } catch (error) {
    edgeTtsCooldownUntil = Date.now() + EDGE_TTS_COOLDOWN_MS;
    console.warn('Edge TTS fallback (circuit open 5m):', error?.message || error);
    return {
      audioBase64: null,
      audioMimeType: null,
      voice,
    };
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}
