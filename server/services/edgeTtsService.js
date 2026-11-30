import { UniversalEdgeTTS } from 'edge-tts-universal';

const EDGE_TTS_TIMEOUT_MS = 10000;

export function pickEdgeVoice(languageCode = 'hi-IN') {
  const lower = String(languageCode || 'hi-IN').toLowerCase();
  if (lower.startsWith('te')) return 'te-IN-ShrutiNeural';
  if (lower.startsWith('en')) return 'en-IN-NeerjaNeural';
  return 'hi-IN-SwaraNeural';
}

/**
 * Synthesizes natural Hindi, Telugu, or Indian English speech via zero-key
 * Microsoft Edge Neural voices, wrapped in a 10s timeout with graceful null fallback
 * so the browser's speechSynthesis takes over seamlessly when offline.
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

    return {
      audioBase64: audioBuffer.toString('base64'),
      audioMimeType: 'audio/mpeg',
      voice,
    };
  } catch (error) {
    console.warn('Edge TTS fallback:', error?.message || error);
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
