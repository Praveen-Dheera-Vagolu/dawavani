/**
 * Records live microphone audio via MediaRecorder + Web Audio API AnalyserNode
 * with 2.5s post-speech silence auto-stop and full resource cleanup.
 */
export async function createLiveAudioRecorder({
  onLevel,
  onAutoStop,
  silenceMs = 2500,
  maxMs = 20000,
} = {}) {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia ||
    typeof MediaRecorder === 'undefined'
  ) {
    throw new Error('Microphone recording is not supported in this browser.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeCandidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];
  const selectedMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  const recorder = selectedMime
    ? new MediaRecorder(stream, { mimeType: selectedMime })
    : new MediaRecorder(stream);

  const chunks = [];
  let audioContext = null;
  let rafId = null;
  let maxTimer = null;
  let stopped = false;
  let cancelled = false;
  let hasSpoken = false;
  const startedAt = Date.now();
  let lastSoundAt = startedAt;

  function cleanupResources() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (maxTimer) {
      clearTimeout(maxTimer);
      maxTimer = null;
    }
    try {
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      // Ignore track stop errors
    }
    if (audioContext) {
      try {
        audioContext.close();
      } catch {
        // Ignore close errors
      }
      audioContext = null;
    }
  }

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  recorder.onstop = () => {
    cleanupResources();
    if (cancelled) return;
    const blobType = recorder.mimeType || selectedMime || 'audio/webm';
    const blob = new Blob(chunks, { type: blobType });
    onAutoStop?.({
      blob,
      wasSilent: !hasSpoken && blob.size < 1024,
    });
  };

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const buffer = new Uint8Array(analyser.frequencyBinCount);
      const monitor = () => {
        if (stopped || cancelled) return;
        analyser.getByteTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const v = (buffer[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        onLevel?.(Math.min(1, rms * 3.5));

        const now = Date.now();
        if (rms > 0.018) {
          hasSpoken = true;
          lastSoundAt = now;
        } else if (hasSpoken && now - lastSoundAt >= silenceMs) {
          stop();
          return;
        } else if (!hasSpoken && now - startedAt >= silenceMs * 2.5) {
          stop();
          return;
        }

        rafId = requestAnimationFrame(monitor);
      };
      rafId = requestAnimationFrame(monitor);
    }
  } catch {
    // Proceed even if AnalyserNode fails
  }

  maxTimer = setTimeout(() => {
    stop();
  }, maxMs);

  function stop() {
    if (stopped || cancelled) return;
    stopped = true;
    try {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        cleanupResources();
      }
    } catch {
      cleanupResources();
    }
  }

  function cancel() {
    cancelled = true;
    stopped = true;
    try {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch {
      // Ignore
    }
    cleanupResources();
  }

  recorder.start(250);
  return { stop, cancel };
}

/**
 * Browser SpeechRecognition wrapper with 2.5s silence debounce and early-onend flush.
 */
export function createBrowserSpeechRecognizer({
  language = 'hi-IN',
  onInterim,
  onFinal,
  onError,
  silenceMs = 2500,
} = {}) {
  const SpeechRec =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  if (!SpeechRec) {
    return null;
  }

  const recognition = new SpeechRec();
  const isMobileUa =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  recognition.lang = language;
  recognition.interimResults = true;
  recognition.continuous = !isMobileUa;

  let debounceTimer = null;
  let accumulatedFinal = '';
  let latestInterim = '';
  let finalized = false;
  let cancelled = false;

  function clearDebounce() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  function finalizeOnce(text) {
    if (finalized || cancelled) return;
    finalized = true;
    clearDebounce();
    try {
      recognition.stop();
    } catch {
      // Ignore stop error
    }
    onFinal?.(String(text || '').trim());
  }

  function scheduleDebounce() {
    clearDebounce();
    debounceTimer = setTimeout(() => {
      const combined = `${accumulatedFinal} ${latestInterim}`.trim();
      finalizeOnce(combined);
    }, silenceMs);
  }

  recognition.onresult = (event) => {
    if (cancelled || finalized) return;
    let finalSegment = '';
    let interimSegment = '';

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result[0]?.transcript || '';
      if (result.isFinal) {
        finalSegment += ` ${text}`;
      } else {
        interimSegment += ` ${text}`;
      }
    }

    if (finalSegment.trim()) {
      accumulatedFinal = `${accumulatedFinal} ${finalSegment}`.trim();
    }
    latestInterim = interimSegment.trim();

    const preview = `${accumulatedFinal} ${latestInterim}`.trim();
    onInterim?.(preview);
    scheduleDebounce();
  };

  recognition.onerror = (ev) => {
    if (cancelled || finalized) return;
    clearDebounce();
    const combined = `${accumulatedFinal} ${latestInterim}`.trim();
    if (combined) {
      finalizeOnce(combined);
      return;
    }
    finalized = true;
    onError?.(ev.error || 'speech_error');
  };

  recognition.onend = () => {
    if (cancelled || finalized) return;
    const combined = `${accumulatedFinal} ${latestInterim}`.trim();
    finalizeOnce(combined);
  };

  return {
    start() {
      debounceTimer = setTimeout(() => {
        const combined = `${accumulatedFinal} ${latestInterim}`.trim();
        finalizeOnce(combined);
      }, 6000);
      recognition.start();
    },
    stop() {
      const combined = `${accumulatedFinal} ${latestInterim}`.trim();
      finalizeOnce(combined);
    },
    cancel() {
      cancelled = true;
      clearDebounce();
      try {
        recognition.abort();
      } catch {
        // Ignore
      }
    },
  };
}

/**
 * Plays a gentle dual-tone Web Audio API ringtone pulse and returns stopRingtone().
 */
export function startSoftRingtone() {
  let ctx = null;
  let intervalId = null;
  let stopped = false;

  function playBurst() {
    if (stopped || !ctx) return;
    try {
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      gain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(440, now);
      osc2.frequency.setValueAtTime(480, now);

      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.6);
      osc2.stop(now + 0.6);
    } catch {
      // Ignore autoplay/WebAudio blocks
    }
  }

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      ctx = new AudioCtx();
      playBurst();
      intervalId = setInterval(playBurst, 1600);
    }
  } catch {
    // Fail gracefully if Web Audio API is blocked
  }

  return function stopRingtone() {
    if (stopped) return;
    stopped = true;
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (ctx) {
      try {
        ctx.close();
      } catch {
        // Ignore close error
      }
      ctx = null;
    }
  };
}
