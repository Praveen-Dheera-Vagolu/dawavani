let activeAudio = null;
let activeFinish = null;
let activeTimer = null;
let activeCancelDebounceTimer = null;
let playSessionId = 0;

const mealAudioCache = new Map();

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices?.();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      window.speechSynthesis.getVoices?.();
    });
  } catch {
    // Ignore speechSynthesis init errors
  }
}

/**
 * Unlocks browser speechSynthesis synchronously on a user gesture
 * so async responses arriving shortly afterward can still speak cleanly.
 */
export function warmUpSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.getVoices?.();
    window.speechSynthesis.resume?.();
  } catch {
    // Ignore warmup errors
  }
}

/**
 * Retrieves cached TTS audio/text payload for instant replay (<200ms).
 */
export function getCachedAudio(cacheKey) {
  if (!cacheKey) return null;
  return mealAudioCache.get(cacheKey) || null;
}

/**
 * Stores a TTS payload in the local in-memory cache.
 */
export function setCachedAudio(cacheKey, payload) {
  if (!cacheKey || !payload) return;
  mealAudioCache.set(cacheKey, {
    spokenText: payload.spokenText || '',
    audioBase64: payload.audioBase64 || null,
    audioMimeType: payload.audioMimeType || null,
  });
}

/**
 * Immediately stops any active HTML5 Audio or browser speechSynthesis utterance
 * so voices never overlap.
 */
export function stopCurrentAudio() {
  playSessionId += 1;

  if (activeCancelDebounceTimer) {
    clearTimeout(activeCancelDebounceTimer);
    activeCancelDebounceTimer = null;
  }

  if (activeTimer) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }

  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.src = '';
    } catch {
      // Ignore cleanup errors
    }
    activeAudio = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speechSynthesis cancel errors
    }
  }

  if (activeFinish) {
    const fn = activeFinish;
    activeFinish = null;
    fn();
  }
}

function speakWithBrowserFallback(text, language, sessionId, finishOnce) {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    !text
  ) {
    finishOnce();
    return;
  }

  // Chromium silent-drop fix: wait 60ms after speechSynthesis.cancel()
  activeCancelDebounceTimer = setTimeout(() => {
    activeCancelDebounceTimer = null;
    if (sessionId !== playSessionId) {
      finishOnce();
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language;
      utterance.rate = 0.92;

      const voices = window.speechSynthesis.getVoices?.() || [];
      const exactLang = language.toLowerCase();
      const prefix = exactLang.split('-')[0];
      const matchedVoice =
        voices.find((v) => v.lang?.toLowerCase() === exactLang) ||
        voices.find((v) => v.lang?.toLowerCase().startsWith(prefix));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onend = () => finishOnce();
      utterance.onerror = () => finishOnce();

      const estimatedMs = Math.max(4000, Math.min(25000, text.length * 140));
      activeTimer = setTimeout(() => finishOnce(), estimatedMs);

      window.speechSynthesis.speak(utterance);
      window.speechSynthesis.resume?.();
    } catch {
      finishOnce();
    }
  }, 60);
}

/**
 * Plays Sarvam MP3 audioBase64 when available, falling back cleanly to
 * browser speechSynthesis in native hi-IN / te-IN script.
 */
export function playSpokenResponse({
  spokenText,
  audioBase64,
  audioMimeType,
  language = 'hi-IN',
  onStart,
  onEnd,
}) {
  stopCurrentAudio();

  if (!spokenText && !audioBase64) {
    onEnd?.();
    return;
  }

  const sessionId = playSessionId;
  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    if (activeTimer) {
      clearTimeout(activeTimer);
      activeTimer = null;
    }
    if (activeCancelDebounceTimer) {
      clearTimeout(activeCancelDebounceTimer);
      activeCancelDebounceTimer = null;
    }
    activeAudio = null;
    if (activeFinish === finishOnce) {
      activeFinish = null;
    }
    onEnd?.();
  };

  activeFinish = finishOnce;
  onStart?.();

  if (audioBase64) {
    try {
      const mime = audioMimeType || 'audio/mpeg';
      const audio = new Audio(`data:${mime};base64,${audioBase64}`);
      activeAudio = audio;

      audio.onended = () => finishOnce();
      audio.onerror = () => {
        activeAudio = null;
        if (sessionId === playSessionId) {
          speakWithBrowserFallback(spokenText, language, sessionId, finishOnce);
        } else {
          finishOnce();
        }
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          activeAudio = null;
          if (sessionId === playSessionId) {
            speakWithBrowserFallback(spokenText, language, sessionId, finishOnce);
          } else {
            finishOnce();
          }
        });
      }
      return;
    } catch {
      activeAudio = null;
    }
  }

  speakWithBrowserFallback(spokenText, language, sessionId, finishOnce);
}
