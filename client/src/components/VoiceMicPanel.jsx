import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import LockoutEscalation from './LockoutEscalation.jsx';
import {
  sendVoiceAudioQuery,
  sendVoiceTextQuery,
} from '../utils/api.js';
import {
  getCachedAudio,
  setCachedAudio,
  stopCurrentAudio,
} from '../utils/audioPlayer.js';
import {
  getLabels,
  getQuickVoiceChips,
} from '../utils/i18n.js';
import {
  createBrowserSpeechRecognizer,
  createLiveAudioRecorder,
} from '../utils/speechCapture.js';

const CACHEABLE_ACTIONS = new Set([
  'TIMING_GUIDANCE',
  'FOOD_GUIDANCE',
  'SAFE_TO_TAKE',
]);

export default function VoiceMicPanel({
  open,
  onClose,
  health,
  language,
  activePrescription,
  isAwaitingCaregiverConfirm,
  onPlayAudio,
  onSafetyAlert,
  onPrescriptionUpdated,
}) {
  const labels = getLabels(language);
  const isLiveStt = Boolean(health?.hasSarvamKey);
  const chips = getQuickVoiceChips(activePrescription, language);

  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [typedQuery, setTypedQuery] = useState('');
  const [micNotice, setMicNotice] = useState('');
  const [sarvamKeyNotice, setSarvamKeyNotice] = useState('');
  const [response, setResponse] = useState(null);
  const [servedFromCache, setServedFromCache] = useState(false);

  const recorderRef = useRef(null);
  const recognizerRef = useRef(null);
  const backchannelTimerRef = useRef(null);

  function clearBackchannelTimer() {
    if (backchannelTimerRef.current) {
      clearTimeout(backchannelTimerRef.current);
      backchannelTimerRef.current = null;
    }
  }

  function cleanupCapture() {
    clearBackchannelTimer();
    if (recorderRef.current) {
      recorderRef.current.cancel();
      recorderRef.current = null;
    }
    if (recognizerRef.current) {
      recognizerRef.current.cancel();
      recognizerRef.current = null;
    }
    setListening(false);
    setAudioLevel(0);
  }

  useEffect(() => {
    if (!open) {
      cleanupCapture();
    }
    return () => {
      cleanupCapture();
    };
  }, [open]);

  if (!open) return null;

  function scheduleSmartBackchannel(skipBackchannel = false) {
    clearBackchannelTimer();
    if (skipBackchannel) return;

    backchannelTimerRef.current = setTimeout(() => {
      backchannelTimerRef.current = null;
      onPlayAudio({
        spokenText: labels.voiceBackchannel,
        language,
      });
    }, 200);
  }

  function handleQueryResult(res, { fromCache = false } = {}) {
    clearBackchannelTimer();
    setSarvamKeyNotice('');

    if (res?.keyMissing && res?.errorCode === 'SARVAM_KEY_NOT_SET') {
      stopCurrentAudio();
      setSarvamKeyNotice(res.message);
      return;
    }

    if (!res?.ok) {
      stopCurrentAudio();
      setMicNotice(res?.message || 'Unable to process voice query.');
      return;
    }

    setServedFromCache(fromCache);
    setResponse(res);

    if (
      !fromCache &&
      activePrescription?.id &&
      res.matchedItem?.id &&
      CACHEABLE_ACTIONS.has(res.actionType)
    ) {
      const cacheKey = `${activePrescription.id}:${res.matchedItem.id}:${language}:${res.actionType}`;
      setCachedAudio(cacheKey, {
        spokenText: res.spokenText,
        audioBase64: res.audioBase64,
        audioMimeType: res.audioMimeType,
      });
    }

    if (res.actionType === 'BLOCK_DOUBLE_DOSE') {
      const prevTakenAt = res.meta?.previousTakenAt ?? res.previousTakenAt ?? null;
      onSafetyAlert({
        type: 'BLOCK_DOUBLE_DOSE',
        brandName: res.matchedItem?.brand_name,
        clinicName: activePrescription?.clinic_name,
        clinicPhone: res.clinicPhone || activePrescription?.clinic_phone,
        previousTakenAt: prevTakenAt,
        spokenText: res.spokenText,
        englishSubtitle: res.spokenTextEn,
        audioBase64: res.audioBase64,
        audioMimeType: res.audioMimeType,
      });
    } else if (res.actionType === 'CALL_CLINIC') {
      onSafetyAlert({
        type: 'CALL_CLINIC',
        brandName: res.matchedItem?.brand_name,
        clinicName: activePrescription?.clinic_name,
        clinicPhone: res.clinicPhone || activePrescription?.clinic_phone,
        ocrConfidence: res.matchedItem?.ocr_confidence,
        riskTier: res.matchedItem?.risk_tier,
        spokenText: res.spokenText,
        englishSubtitle: res.spokenTextEn,
        audioBase64: res.audioBase64,
        audioMimeType: res.audioMimeType,
      });
    }

    if (res.spokenText || res.audioBase64) {
      onPlayAudio({
        spokenText: res.spokenText,
        audioBase64: res.audioBase64,
        audioMimeType: res.audioMimeType,
        language,
      });
    }

    if (
      res.actionType === 'DOSE_LOGGED' ||
      res.actionType === 'BLOCK_DOUBLE_DOSE' ||
      res.actionType === 'CALL_CLINIC' ||
      res.actionType === 'NOISE_RETRY'
    ) {
      onPrescriptionUpdated?.();
    }
  }

  async function dispatchTextQuery(transcriptText, { skipBackchannel = false } = {}) {
    if (!activePrescription) return;
    setProcessing(true);
    setMicNotice('');
    setSarvamKeyNotice('');

    scheduleSmartBackchannel(skipBackchannel);

    try {
      const res = await sendVoiceTextQuery(
        transcriptText,
        activePrescription.id,
        language
      );
      handleQueryResult(res);
    } catch (err) {
      clearBackchannelTimer();
      stopCurrentAudio();
      setMicNotice(err.message || 'Voice query failed.');
    } finally {
      setProcessing(false);
    }
  }

  async function dispatchAudioQuery(blob, wasSilent) {
    if (!activePrescription) return;
    if (wasSilent) {
      await dispatchTextQuery('', { skipBackchannel: true });
      return;
    }

    setProcessing(true);
    setMicNotice('');
    setSarvamKeyNotice('');
    scheduleSmartBackchannel(false);

    try {
      const res = await sendVoiceAudioQuery(
        blob,
        activePrescription.id,
        language
      );
      handleQueryResult(res);
    } catch (err) {
      clearBackchannelTimer();
      stopCurrentAudio();
      setMicNotice(err.message || 'Audio upload failed.');
    } finally {
      setProcessing(false);
    }
  }

  async function handleStartMic() {
    if (!activePrescription || processing) return;

    stopCurrentAudio();
    setMicNotice('');
    setSarvamKeyNotice('');
    setInterimText('');

    if (isLiveStt) {
      try {
        setListening(true);
        const recorder = await createLiveAudioRecorder({
          silenceMs: 2500,
          maxMs: 20000,
          onLevel: (lvl) => setAudioLevel(lvl),
          onAutoStop: ({ blob, wasSilent }) => {
            recorderRef.current = null;
            setListening(false);
            setAudioLevel(0);
            dispatchAudioQuery(blob, wasSilent);
          },
        });
        recorderRef.current = recorder;
      } catch {
        setListening(false);
        setMicNotice(
          'Microphone unavailable — tap any Quick-Test Voice Chip or type below.'
        );
      }
      return;
    }

    const recognizer = createBrowserSpeechRecognizer({
      language,
      silenceMs: 2500,
      onInterim: (preview) => setInterimText(preview),
      onFinal: (finalText) => {
        recognizerRef.current = null;
        setListening(false);
        dispatchTextQuery(finalText, { skipBackchannel: !finalText });
      },
      onError: () => {
        recognizerRef.current = null;
        setListening(false);
        setMicNotice(
          'Microphone unavailable — tap any Quick-Test Voice Chip or type below.'
        );
      },
    });

    if (!recognizer) {
      setMicNotice(
        'Microphone unavailable — tap any Quick-Test Voice Chip or type below.'
      );
      return;
    }

    try {
      recognizerRef.current = recognizer;
      setListening(true);
      recognizer.start();
    } catch {
      recognizerRef.current = null;
      setListening(false);
      setMicNotice(
        'Microphone unavailable — tap any Quick-Test Voice Chip or type below.'
      );
    }
  }

  function handleDoneSpeaking() {
    if (recorderRef.current) {
      recorderRef.current.stop();
      return;
    }
    if (recognizerRef.current) {
      recognizerRef.current.stop();
    }
  }

  function handleReplayResponse() {
    if (!response) return;
    if (
      activePrescription?.id &&
      response.matchedItem?.id &&
      CACHEABLE_ACTIONS.has(response.actionType)
    ) {
      const cacheKey = `${activePrescription.id}:${response.matchedItem.id}:${language}:${response.actionType}`;
      const cached = getCachedAudio(cacheKey);
      if (cached) {
        setServedFromCache(true);
        onPlayAudio({
          spokenText: cached.spokenText,
          audioBase64: cached.audioBase64,
          audioMimeType: cached.audioMimeType,
          language,
        });
        return;
      }
    }
    onPlayAudio({
      spokenText: response.spokenText,
      audioBase64: response.audioBase64,
      audioMimeType: response.audioMimeType,
      language,
    });
  }

  const bars = [0.25, 0.45, 0.7, 1.0, 0.7, 0.45, 0.25];
  const prevLockTime =
    response?.meta?.previousTakenAt ?? response?.previousTakenAt ?? null;

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[2px] flex justify-center items-end"
      role="dialog"
      aria-modal="true"
      aria-label="Voice Assistant"
    >
      <div className="w-full max-w-[430px] max-h-[92vh] bg-sky-50/40 rounded-t-3xl shadow-2xl border-x border-t border-sky-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-sky-100 px-4 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h2 className="text-lg font-bold text-slate-900 leading-snug truncate">
              {labels.voiceTitle}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 truncate">
                {activePrescription?.clinic_name || 'No Prescription'}
              </span>
              <span className="text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-0.5 rounded-full">
                {language}
              </span>
              <span className="text-xs font-semibold bg-sky-600 text-white px-2.5 py-0.5 rounded-full">
                {isLiveStt ? 'Sarvam Live' : 'Demo Voice'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              cleanupCapture();
              onClose();
            }}
            className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-slate-700 cursor-pointer shrink-0"
            aria-label="Close voice panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white">
          {isAwaitingCaregiverConfirm && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-950 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{labels.voiceCaregiverLockNote}</span>
            </div>
          )}

          {/* Hero Mic Control */}
          <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 flex flex-col items-center text-center space-y-3">
            {!listening ? (
              <button
                type="button"
                disabled={processing || !activePrescription}
                onClick={handleStartMic}
                className="w-full min-h-20 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white px-4 py-4 flex items-center justify-center gap-3.5 cursor-pointer shadow-md shadow-sky-600/20 transition"
              >
                {processing ? (
                  <Loader2 className="w-7 h-7 animate-spin text-white" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                    <Mic className="w-6 h-6 text-white" />
                  </div>
                )}
                <div className="text-left">
                  <div className="text-base font-bold leading-snug">
                    {processing ? labels.voiceChecking : labels.voiceTapMic}
                  </div>
                  <div className="text-xs font-medium text-sky-100 mt-0.5">
                    {processing ? labels.voiceCheckingSub : labels.voiceTapMicSub}
                  </div>
                </div>
              </button>
            ) : (
              <div className="w-full space-y-3">
                <div className="rounded-2xl bg-white border border-sky-300 p-4 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-center gap-2 text-sky-700 font-bold text-base">
                    <span className="w-3 h-3 rounded-full bg-sky-600 animate-ping" />
                    <span>{labels.voiceListening}</span>
                  </div>
                  <p className="text-xs font-medium text-slate-600">
                    {labels.voiceListeningSub}
                  </p>

                  {/* 7-Bar Audio Level Meter */}
                  <div className="flex items-end justify-center gap-1.5 h-8 pt-1">
                    {bars.map((scale, idx) => {
                      const activeHeight = isLiveStt
                        ? Math.max(20, Math.round((audioLevel * scale + 0.15) * 100))
                        : Math.max(25, Math.round((0.35 + scale * 0.4) * 100));
                      return (
                        <span
                          key={idx}
                          style={{ height: `${Math.min(100, activeHeight)}%` }}
                          className="w-2 rounded-full bg-sky-500 transition-all duration-100"
                        />
                      );
                    })}
                  </div>

                  {interimText && (
                    <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900">
                      “{interimText}”
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleDoneSpeaking}
                  className="w-full min-h-14 rounded-2xl bg-red-600 hover:bg-red-700 text-white px-4 py-3 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>
                    {labels.voiceDoneSpeaking} ({labels.voiceDoneSpeakingSub})
                  </span>
                </button>
              </div>
            )}

            {micNotice && (
              <div className="w-full rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                {micNotice}
              </div>
            )}

            {sarvamKeyNotice && (
              <div className="w-full rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950 text-left">
                {sarvamKeyNotice}
              </div>
            )}
          </div>

          {/* Structured Clinical Response Card */}
          {response && (
            <div className="space-y-3">
              {response.actionType === 'BLOCK_DOUBLE_DOSE' ? (
                <LockoutEscalation
                  type="BLOCK_DOUBLE_DOSE"
                  language={language}
                  brandName={response.matchedItem?.brand_name}
                  clinicName={activePrescription?.clinic_name}
                  clinicPhone={response.clinicPhone || activePrescription?.clinic_phone}
                  previousTakenAt={prevLockTime}
                  spokenText={response.spokenText}
                  englishSubtitle={response.spokenTextEn}
                  onPlayAudio={handleReplayResponse}
                />
              ) : response.actionType === 'CALL_CLINIC' ? (
                <LockoutEscalation
                  type="CALL_CLINIC"
                  language={language}
                  brandName={response.matchedItem?.brand_name}
                  clinicName={activePrescription?.clinic_name}
                  clinicPhone={response.clinicPhone || activePrescription?.clinic_phone}
                  ocrConfidence={response.matchedItem?.ocr_confidence}
                  riskTier={response.matchedItem?.risk_tier}
                  spokenText={response.spokenText}
                  englishSubtitle={response.spokenTextEn}
                  onPlayAudio={handleReplayResponse}
                />
              ) : (
                <div className="rounded-2xl border border-sky-200 bg-white p-4 space-y-3 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold bg-sky-100 text-sky-800 px-2.5 py-0.5 rounded-full">
                        {response.intent}
                      </span>
                      <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full">
                        {response.actionType}
                      </span>
                    </div>

                    <span className="text-xs font-semibold bg-sky-50 border border-sky-200 text-sky-700 px-2.5 py-0.5 rounded-full">
                      {servedFromCache
                        ? 'Cached (<200ms)'
                        : response.ttsFallback === 'sarvam'
                          ? 'Sarvam Bulbul V4'
                          : 'Browser Voice'}
                    </span>
                  </div>

                  {response.transcript && (
                    <p className="text-xs font-medium text-slate-500">
                      Heard: “{response.transcript}”
                    </p>
                  )}

                  {response.matchedItem && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{response.matchedItem.brand_name}</span>
                    </div>
                  )}

                  <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 space-y-1">
                    <p className="text-base font-semibold text-slate-900 leading-relaxed">
                      {response.spokenText}
                    </p>
                    {response.spokenTextEn && (
                      <p className="text-xs font-medium text-slate-600">
                        {response.spokenTextEn}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleReplayResponse}
                    className="w-full min-h-12 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Volume2 className="w-5 h-5" />
                    <span>
                      {labels.listen} ({labels.listenSub})
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Prescription-Aware Quick-Test Voice Chips */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 uppercase tracking-wide">
              <Sparkles className="w-4 h-4 text-sky-600" />
              <span>{labels.voiceChipsTitle}</span>
            </div>
            <div className="space-y-2">
              {chips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  disabled={processing || listening || !activePrescription}
                  onClick={() =>
                    dispatchTextQuery(chip.transcript, {
                      skipBackchannel: chip.transcript === '',
                    })
                  }
                  className="w-full min-h-14 rounded-2xl border border-sky-200 bg-white hover:border-sky-400 hover:bg-sky-50/70 px-4 py-3 text-left transition cursor-pointer disabled:opacity-50"
                >
                  <div className="text-sm font-bold text-slate-900 leading-snug">
                    {chip.label}
                  </div>
                  <div className="text-xs font-medium text-sky-700 mt-0.5">
                    {chip.englishHint}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Typed Fallback Query */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (processing || !activePrescription) return;
              const q = typedQuery.trim();
              dispatchTextQuery(q, { skipBackchannel: !q });
              setTypedQuery('');
            }}
            className="flex items-center gap-2.5 pt-1"
          >
            <input
              type="text"
              value={typedQuery}
              onChange={(e) => setTypedQuery(e.target.value)}
              placeholder={labels.voiceInputPlaceholder}
              className="flex-1 min-h-12 rounded-xl border border-sky-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={processing || !activePrescription}
              className="min-h-12 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold flex items-center justify-center cursor-pointer transition"
              aria-label="Send question"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
