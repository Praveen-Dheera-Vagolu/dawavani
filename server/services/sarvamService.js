import { SarvamAIClient } from 'sarvamai';
import { getRuntimeConfig } from '../utils/config.js';

let cachedClient = null;
let cachedKey = null;

function getSarvamClient() {
  const { hasSarvamKey } = getRuntimeConfig();
  if (!hasSarvamKey) {
    return null;
  }
  const apiKey = process.env.SARVAM_API_KEY.trim();
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new SarvamAIClient({ apiSubscriptionKey: apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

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

function pickSpeakerForLanguage(languageCode = 'hi-IN') {
  const lower = String(languageCode || 'hi-IN').toLowerCase();
  if (lower.startsWith('te')) return 'kavitha_te_conversation';
  if (lower.startsWith('en')) return 'simran_en_customer';
  return 'kavya_hi_conversational';
}

/**
 * Transcribes patient voice audio via Sarvam saaras:v4 (codemix) with active medicine keyterms.
 */
export async function transcribeAudio(
  audioBuffer,
  mimeType = 'audio/webm',
  languageCode = 'hi-IN',
  keyterms = []
) {
  const client = getSarvamClient();
  if (!client) {
    return {
      keyMissing: true,
      errorCode: 'SARVAM_KEY_NOT_SET',
      message:
        'Live audio recording captured — please use browser microphone speech recognition, Quick-Test Voice Chips, or type below.',
    };
  }

  try {
    const ext = getAudioExtension(mimeType);
    const cleanKeyterms = normalizeKeyterms(keyterms);
    const response = await client.speechToText.transcribe(
      {
        file: {
          data: audioBuffer,
          filename: `audio.${ext}`,
          contentType: mimeType || 'audio/webm',
        },
        model: 'saaras:v4',
        mode: 'codemix',
        language_code: languageCode || 'hi-IN',
        ...(cleanKeyterms.length > 0 ? { keyterms: cleanKeyterms } : {}),
      },
      { timeoutInSeconds: 12 }
    );

    return {
      ok: true,
      transcript: response.transcript || '',
      language_code: response.language_code || languageCode || 'hi-IN',
    };
  } catch (error) {
    console.warn('Sarvam STT error:', error.message);
    return {
      error: true,
      message: error.message || 'Sarvam STT transcription failed.',
    };
  }
}

/**
 * Synthesizes natural Hindi/Telugu/English speech via Sarvam bulbul:v4-flash.
 * Falls back cleanly to null audio so client uses browser speechSynthesis.
 */
export async function synthesizeSpeech(text, languageCode = 'hi-IN') {
  const client = getSarvamClient();
  if (!client || !text || !String(text).trim()) {
    return {
      keyMissing: !client,
      audioBase64: null,
      audioMimeType: null,
    };
  }

  try {
    const lang = languageCode || 'hi-IN';
    const response = await client.textToSpeech.convert(
      {
        text: String(text).slice(0, 2400),
        language_code: lang,
        model: 'bulbul:v4-flash',
        speaker: pickSpeakerForLanguage(lang),
        pace: 0.95,
        output_audio_codec: 'mp3',
        enable_preprocessing: true,
      },
      { timeoutInSeconds: 12 }
    );

    const audioBase64 = Array.isArray(response.audios)
      ? response.audios[0] || null
      : null;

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
