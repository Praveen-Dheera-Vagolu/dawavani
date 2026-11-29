import { getRuntimeConfig } from '../utils/config.js';

const SARVAM_STT_URL = 'https://api.sarvam.ai/speech-to-text';
const SARVAM_TTS_URL = 'https://api.sarvam.ai/text-to-speech';
const TIMEOUT_MS = 12000;

function getAudioExtension(mimeType = 'audio/webm') {
  const lower = String(mimeType).toLowerCase();
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  return 'webm';
}

function normalizeKeyterms(keyterms = []) {
  const seen = new Set();
  const clean = [];
  for (const term of keyterms) {
    const trimmed = String(term || '').trim().slice(0, 64);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(trimmed);
    if (clean.length >= 50) break;
  }
  return clean;
}

/**
 * Transcribes patient audio via Sarvam saaras:v4 (codemix) with active medicine keyterms.
 */
export async function transcribeAudio(
  audioBuffer,
  mimeType = 'audio/webm',
  languageCode = 'hi-IN',
  keyterms = []
) {
  const { hasSarvamKey } = getRuntimeConfig();
  if (!hasSarvamKey) {
    return {
      keyMissing: true,
      errorCode: 'SARVAM_KEY_NOT_SET',
      message:
        'SARVAM_API_KEY not set — use browser voice or quick-test voice chips in Demo Mode.',
    };
  }

  try {
    const ext = getAudioExtension(mimeType);
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([audioBuffer], { type: mimeType || 'audio/webm' }),
      `audio.${ext}`
    );
    formData.append('model', 'saaras:v4');
    formData.append('mode', 'codemix');
    formData.append('language_code', languageCode || 'hi-IN');

    const cleanKeyterms = normalizeKeyterms(keyterms);
    if (cleanKeyterms.length > 0) {
      formData.append('keyterms', JSON.stringify(cleanKeyterms));
    }

    const res = await fetch(SARVAM_STT_URL, {
      method: 'POST',
      headers: {
        'api-subscription-key': process.env.SARVAM_API_KEY.trim(),
      },
      body: formData,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        error: true,
        message: `Sarvam STT HTTP ${res.status}: ${errText.slice(0, 200)}`,
      };
    }

    const data = await res.json();
    return {
      ok: true,
      transcript: data.transcript || '',
      language_code: data.language_code || languageCode || 'hi-IN',
    };
  } catch (error) {
    return {
      error: true,
      message: error.message || 'Sarvam STT request failed',
    };
  }
}

/**
 * Synthesizes native Hindi/Telugu/English speech via Sarvam bulbul:v4-flash.
 * Gracefully falls back to null audio so client can use browser speechSynthesis.
 */
export async function synthesizeSpeech(text, languageCode = 'hi-IN') {
  const { hasSarvamKey } = getRuntimeConfig();
  if (!hasSarvamKey || !text || !String(text).trim()) {
    return {
      keyMissing: !hasSarvamKey,
      audioBase64: null,
      audioMimeType: null,
    };
  }

  const lang = languageCode || 'hi-IN';
  const speaker =
    lang === 'hi-IN' ? 'kavya_hi_conversational' : 'simran_en_customer';

  try {
    const res = await fetch(SARVAM_TTS_URL, {
      method: 'POST',
      headers: {
        'api-subscription-key': process.env.SARVAM_API_KEY.trim(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: String(text).slice(0, 2400),
        language_code: lang,
        model: 'bulbul:v4-flash',
        speaker,
        pace: 0.95,
        output_audio_codec: 'mp3',
        enable_preprocessing: true,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn(`Sarvam TTS HTTP ${res.status}: ${errText.slice(0, 200)}`);
      return { ok: false, audioBase64: null, audioMimeType: null };
    }

    const data = await res.json();
    const audioBase64 = Array.isArray(data.audios) ? data.audios[0] || null : null;

    return {
      ok: Boolean(audioBase64),
      audioBase64,
      audioMimeType: audioBase64 ? 'audio/mpeg' : null,
    };
  } catch (error) {
    console.warn('Sarvam TTS fallback:', error.message);
    return { ok: false, audioBase64: null, audioMimeType: null };
  }
}
