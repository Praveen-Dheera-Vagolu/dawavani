import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mic,
  RotateCcw,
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
  warmUpSpeech,
} from '../utils/audioPlayer.js';
import {
  getLabels,
  getLangKey,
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
  'MEDICINE_OVERVIEW',
]);

function getPillColorMeta(appearance = '', langKey = 'hi') {
  const lower = String(appearance || '').toLowerCase();
  if (lower.includes('yellow') || lower.includes('peeli')) {
    return {
      dotClass: 'bg-yellow-400 border-yellow-600',
      label: langKey === 'te' ? 'పసుపు' : langKey === 'en' ? 'Yellow' : 'पीली',
    };
  }
  if (lower.includes('pink') || lower.includes('gulabi')) {
    return {
      dotClass: 'bg-pink-400 border-pink-600',
      label: langKey === 'te' ? 'గులాబీ' : langKey === 'en' ? 'Pink' : 'गुलाबी',
    };
  }
  if (lower.includes('blue')) {
    return {
      dotClass: 'bg-sky-400 border-sky-600',
      label: langKey === 'te' ? 'నీలం' : langKey === 'en' ? 'Blue' : 'नीली',
    };
  }
  return {
    dotClass: 'bg-white border-slate-400',
    label: langKey === 'te' ? 'తెలుపు' : langKey === 'en' ? 'White' : 'सफेद',
  };
}

function buildFollowUpChips(activeItem, langKey) {
  if (!activeItem) return [];
  const name = activeItem.brand_name;

  if (langKey === 'te') {
    return [
      { id: 'fu-food', label: `${name} ఆహారంతో ఎప్పుడు?`, transcript: `${name} ఖాళీ కడుపుతో వేసుకోవాలా?` },
      { id: 'fu-time', label: `${name} సమయం`, transcript: `${name} ఎప్పుడు వేసుకోవాలి?` },
      { id: 'fu-log', label: `${name} వేసుకున్నాను`, transcript: `నేను ${name} వేసుకున్నాను` },
      { id: 'fu-double', label: `మళ్ళీ వేసుకోవాలా?`, transcript: `${name} మళ్ళీ వేసుకోవాలా?` },
    ];
  }
  if (langKey === 'en') {
    return [
      { id: 'fu-food', label: `Food rule for ${name}?`, transcript: `Should I take ${name} on an empty stomach?` },
      { id: 'fu-time', label: `When to take ${name}?`, transcript: `When should I take ${name}?` },
      { id: 'fu-log', label: `I took ${name}`, transcript: `I took ${name}` },
      { id: 'fu-double', label: `Take ${name} again?`, transcript: `Can I take ${name} again?` },
    ];
  }
  return [
    { id: 'fu-food', label: `${name} खाली पेट या बाद में?`, transcript: `${name} खाली पेट लेनी है?` },
    { id: 'fu-time', label: `${name} किस समय लें?`, transcript: `${name} कब लेनी है?` },
    { id: 'fu-log', label: `${name} ले ली`, transcript: `मैंने ${name} ले ली` },
    { id: 'fu-double', label: `${name} दोबारा लें?`, transcript: `${name} दोबारा ले लूँ?` },
  ];
}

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
  const langKey = getLangKey(language);
  const isLiveStt = Boolean(health?.hasSarvamKey);
  const chips = getQuickVoiceChips(activePrescription, language);

  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [typedQuery, setTypedQuery] = useState('');
  const [micNotice, setMicNotice] = useState('');

  const [messages, setMessages] = useState([]);
  const [activeItemId, setActiveItemId] = useState(null);
  const [pendingIntent, setPendingIntent] = useState(null);

  const recorderRef = useRef(null);
  const recognizerRef = useRef(null);
  const backchannelTimerRef = useRef(null);
  const threadEndRef = useRef(null);

  const regimenItems = activePrescription?.regimen_items || [];
  const activeItem =
    regimenItems.find((item) => item.id === activeItemId) || null;
  const followUpChips = buildFollowUpChips(activeItem, langKey);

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

  // Reset multi-turn conversation cleanly when prescription changes
  useEffect(() => {
    setMessages([]);
    setActiveItemId(null);
    setPendingIntent(null);
    setMicNotice('');
  }, [activePrescription?.id]);

  useEffect(() => {
    if (!open) {
      cleanupCapture();
    }
    return () => {
      cleanupCapture();
    };
  }, [open]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, processing]);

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
    }, 750);
  }

  function handleQueryResult(res, { userText = '', fromCache = false } = {}) {
    clearBackchannelTimer();

    if (!res?.ok) {
      stopCurrentAudio();
      setMicNotice(res?.message || res?.error || 'Unable to process voice query.');
      return;
    }

    const nextActiveId = res.activeItemId ?? res.matchedItem?.id ?? activeItemId;
    setActiveItemId(nextActiveId || null);
    setPendingIntent(res.pendingIntent || null);

    setMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${prev.length}`,
        userText: userText || res.transcript || 'Voice check',
        response: res,
        fromCache,
      },
    ]);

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

  async function dispatchTextQuery(
    transcriptText,
    { skipBackchannel = false, selectedItemId = null, displayLabel = '' } = {}
  ) {
    if (!activePrescription) return;
    warmUpSpeech();
    setProcessing(true);
    setMicNotice('');

    scheduleSmartBackchannel(skipBackchannel);

    try {
      const res = await sendVoiceTextQuery(
        transcriptText,
        activePrescription.id,
        language,
        {
          selectedItemId,
          activeItemId,
          pendingIntent,
        }
      );
      handleQueryResult(res, {
        userText: displayLabel || transcriptText,
      });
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
    scheduleSmartBackchannel(false);

    try {
      const res = await sendVoiceAudioQuery(
        blob,
        activePrescription.id,
        language,
        {
          activeItemId,
          pendingIntent,
        }
      );
      handleQueryResult(res, { userText: res.transcript || '' });
    } catch (err) {
      clearBackchannelTimer();
      stopCurrentAudio();
      setMicNotice(err.message || 'Audio upload failed.');
    } finally {
      setProcessing(false);
    }
  }

  function handleSelectPillColor(item) {
    if (processing || listening) return;
    const colorMeta = getPillColorMeta(item.appearance, langKey);
    dispatchTextQuery(
      `${colorMeta.label} ${item.brand_name}`,
      {
        selectedItemId: item.id,
        displayLabel: `${colorMeta.label} — ${item.brand_name}`,
        skipBackchannel: true,
      }
    );
  }

  function formatMicError(errCode) {
    if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
      return langKey === 'te'
        ? 'మైక్ అనుమతి బ్లాక్ చేయబడింది — బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతి ఇవ్వండి లేదా కింద మందు రంగు నొక్కండి.'
        : langKey === 'en'
          ? 'Microphone permission blocked — allow mic access in browser settings, or tap a Pill Color / chip below.'
          : 'माइक की अनुमति बंद है — ब्राउज़र में माइक चालू करें, या नीचे गोली का रंग / सवाल चुनें।';
    }
    if (errCode === 'no-speech') {
      return langKey === 'te'
        ? 'మాట వినిపించలేదు — మళ్ళీ ప్రయత్నించండి లేదా కింద మందు రంగు నొక్కండి.'
        : langKey === 'en'
          ? 'No speech heard — tap the mic again and speak clearly, or tap a Pill Color / chip below.'
          : 'आवाज़ नहीं सुनाई दी — फिर से माइक दबाकर बोलें, या नीचे गोली का रंग चुनें।';
    }
    return langKey === 'te'
      ? 'మైక్ ఈ బ్రౌజర్‌లో పనిచేయడం లేదు — కింద మందు రంగు లేదా ప్రశ్న నొక్కండి లేదా టైప్ చేయండి.'
      : langKey === 'en'
        ? 'Voice mic unavailable in this browser — tap a Pill Color, Quick-Test Chip, or type your question below.'
        : 'इस ब्राउज़र में माइक उपलब्ध नहीं है — नीचे गोली का रंग, सवाल चुनें या लिखकर पूछें।';
  }

  async function handleStartMic() {
    if (!activePrescription || processing) return;

    warmUpSpeech();
    stopCurrentAudio();
    setMicNotice('');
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
        setMicNotice(formatMicError('not-allowed'));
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
      onError: (errCode) => {
        recognizerRef.current = null;
        setListening(false);
        setMicNotice(formatMicError(errCode));
      },
    });

    if (!recognizer) {
      setMicNotice(formatMicError('unsupported'));
      return;
    }

    try {
      recognizerRef.current = recognizer;
      setListening(true);
      recognizer.start();
    } catch {
      recognizerRef.current = null;
      setListening(false);
      setMicNotice(formatMicError('unsupported'));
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

  function handleReplayTurn(turnResponse) {
    if (!turnResponse) return;
    if (
      activePrescription?.id &&
      turnResponse.matchedItem?.id &&
      CACHEABLE_ACTIONS.has(turnResponse.actionType)
    ) {
      const cacheKey = `${activePrescription.id}:${turnResponse.matchedItem.id}:${language}:${turnResponse.actionType}`;
      const cached = getCachedAudio(cacheKey);
      if (cached) {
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
      spokenText: turnResponse.spokenText,
      audioBase64: turnResponse.audioBase64,
      audioMimeType: turnResponse.audioMimeType,
      language,
    });
  }

  const bars = [0.25, 0.45, 0.7, 1.0, 0.7, 0.45, 0.25];

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[2px] flex justify-center items-end"
      role="dialog"
      aria-modal="true"
      aria-label="Voice Assistant"
    >
      <div className="w-full max-w-[430px] max-h-[92vh] bg-white rounded-t-3xl shadow-2xl border-x border-t border-emerald-200 flex flex-col overflow-hidden animate-card-enter">
        {/* Green Header */}
        <div className="bg-emerald-600 text-white px-4 py-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h2 className="text-lg font-bold leading-snug truncate">
              {labels.voiceTitle}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-emerald-100 truncate">
                {activePrescription?.clinic_name || 'No Prescription'}
              </span>
              <span className="text-[11px] font-bold bg-white/20 text-white px-2 py-0.5 rounded-full">
                {language}
              </span>
              {activeItem && (
                <span className="text-[11px] font-bold bg-white text-emerald-800 px-2.5 py-0.5 rounded-full">
                  Active: {activeItem.brand_name}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopCurrentAudio();
                  setMessages([]);
                  setActiveItemId(null);
                  setPendingIntent(null);
                }}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                aria-label="Reset conversation"
                title="New Conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                cleanupCapture();
                onClose();
              }}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              aria-label="Close voice panel"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white">
          {isAwaitingCaregiverConfirm && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-950 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{labels.voiceCaregiverLockNote}</span>
            </div>
          )}

          {/* Hero Mic Control */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 flex flex-col items-center text-center space-y-3">
            {!listening ? (
              <button
                type="button"
                disabled={processing || !activePrescription}
                onClick={handleStartMic}
                className="w-full min-h-18 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60 text-white px-4 py-3 flex items-center justify-center gap-3.5 cursor-pointer shadow-md shadow-emerald-600/25 animate-mic-ripple transition"
              >
                {processing ? (
                  <Loader2 className="w-7 h-7 animate-spin text-white" />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                    <Mic className="w-6 h-6 text-white" />
                  </div>
                )}
                <div className="text-left">
                  <div className="text-base font-bold leading-snug">
                    {processing ? labels.voiceChecking : labels.voiceTapMic}
                  </div>
                  <div className="text-xs font-medium text-emerald-100 mt-0.5">
                    {processing ? labels.voiceCheckingSub : labels.voiceTapMicSub}
                  </div>
                </div>
              </button>
            ) : (
              <div className="w-full space-y-3">
                <div className="rounded-2xl bg-white border border-emerald-300 p-4 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-center gap-2 text-emerald-700 font-bold text-base">
                    <span className="w-3 h-3 rounded-full bg-emerald-600 animate-ping" />
                    <span>{labels.voiceListening}</span>
                  </div>
                  <p className="text-xs font-medium text-slate-600">
                    {labels.voiceListeningSub}
                  </p>

                  <div className="flex items-end justify-center gap-1.5 h-8 pt-1">
                    {bars.map((scale, idx) => {
                      const activeHeight = isLiveStt
                        ? Math.max(20, Math.round((audioLevel * scale + 0.15) * 100))
                        : Math.max(25, Math.round((0.35 + scale * 0.4) * 100));
                      return (
                        <span
                          key={idx}
                          style={{ height: `${Math.min(100, activeHeight)}%` }}
                          className="w-2 rounded-full bg-emerald-500 transition-all duration-100"
                        />
                      );
                    })}
                  </div>

                  {interimText && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900">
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
          </div>

          {/* Interactive Pill Color Switcher (Changes active tablet & conversation response) */}
          {regimenItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                {langKey === 'te'
                  ? 'మందు రంగు ఎంచుకోండి (Choose Pill Color):'
                  : langKey === 'en'
                    ? 'Tap Pill Color to Switch Medicine:'
                    : 'गोली का रंग चुनें (Switch Tablet):'}
              </div>
              <div className="flex flex-wrap gap-2">
                {regimenItems.map((item) => {
                  const colorMeta = getPillColorMeta(item.appearance, langKey);
                  const isSelected = activeItemId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={processing || listening}
                      onClick={() => handleSelectPillColor(item)}
                      className={`min-h-11 rounded-full px-3.5 py-1.5 text-xs font-bold border-2 flex items-center gap-2 cursor-pointer transition active:scale-95 disabled:opacity-50 ${
                        isSelected
                          ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm'
                          : 'bg-white border-emerald-200 hover:border-emerald-400 text-slate-900'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full border shrink-0 ${colorMeta.dotClass}`}
                      />
                      <span>
                        {colorMeta.label} • {item.brand_name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Multi-Turn Conversation Thread (Supports 4-6+ turns) */}
          {messages.length > 0 && (
            <div className="space-y-3">
              {messages.map((turn) => {
                const res = turn.response;
                const prevLockTime =
                  res?.meta?.previousTakenAt ?? res?.previousTakenAt ?? null;

                return (
                  <div key={turn.id} className="space-y-2 animate-card-enter">
                    {turn.userText && (
                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-emerald-600 text-white px-3.5 py-2 text-sm font-semibold shadow-xs">
                          {turn.userText}
                        </div>
                      </div>
                    )}

                    {res.actionType === 'BLOCK_DOUBLE_DOSE' ? (
                      <LockoutEscalation
                        type="BLOCK_DOUBLE_DOSE"
                        language={language}
                        brandName={res.matchedItem?.brand_name}
                        clinicName={activePrescription?.clinic_name}
                        clinicPhone={res.clinicPhone || activePrescription?.clinic_phone}
                        previousTakenAt={prevLockTime}
                        spokenText={res.spokenText}
                        englishSubtitle={res.spokenTextEn}
                        onPlayAudio={() => handleReplayTurn(res)}
                      />
                    ) : res.actionType === 'CALL_CLINIC' ? (
                      <LockoutEscalation
                        type="CALL_CLINIC"
                        language={language}
                        brandName={res.matchedItem?.brand_name}
                        clinicName={activePrescription?.clinic_name}
                        clinicPhone={res.clinicPhone || activePrescription?.clinic_phone}
                        ocrConfidence={res.matchedItem?.ocr_confidence}
                        riskTier={res.matchedItem?.risk_tier}
                        spokenText={res.spokenText}
                        englishSubtitle={res.spokenTextEn}
                        onPlayAudio={() => handleReplayTurn(res)}
                      />
                    ) : (
                      <div className="rounded-2xl border border-emerald-200 bg-white p-3.5 space-y-2.5 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {res.matchedItem && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 rounded-full">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{res.matchedItem.brand_name}</span>
                              </span>
                            )}
                            <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                              {res.actionType}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleReplayTurn(res)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:bg-emerald-50 px-2 py-1 rounded-lg cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                            <span>{labels.listen}</span>
                          </button>
                        </div>

                        <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 space-y-1">
                          <p className="text-base font-semibold text-slate-900 leading-relaxed">
                            {res.spokenText}
                          </p>
                          {res.spokenTextEn && res.spokenTextEn !== res.spokenText && (
                            <p className="text-xs font-medium text-slate-600">
                              {res.spokenTextEn}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={threadEndRef} />
            </div>
          )}

          {/* Contextual Follow-Up Conversation Chips (Changes dynamically with chosen tablet!) */}
          {followUpChips.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                {langKey === 'te'
                  ? `${activeItem.brand_name} గురించి తదుపరి ప్రశ్న అడగండి:`
                  : langKey === 'en'
                    ? `Ask next about ${activeItem.brand_name}:`
                    : `${activeItem.brand_name} के बारे में आगे पूछें:`}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {followUpChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    disabled={processing || listening}
                    onClick={() =>
                      dispatchTextQuery(chip.transcript, {
                        displayLabel: chip.label,
                      })
                    }
                    className="min-h-12 rounded-xl border border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 px-3 py-2 text-left text-xs font-bold text-emerald-950 cursor-pointer transition disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* General Quick-Test Voice Chips */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 uppercase tracking-wide">
              <Sparkles className="w-4 h-4 text-emerald-600" />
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
                      displayLabel: chip.label,
                    })
                  }
                  className="w-full min-h-14 rounded-2xl border border-emerald-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/70 px-4 py-3 text-left transition cursor-pointer disabled:opacity-50"
                >
                  <div className="text-sm font-bold text-slate-900 leading-snug">
                    {chip.label}
                  </div>
                  <div className="text-xs font-medium text-emerald-700 mt-0.5">
                    {chip.englishHint}
                  </div>
                </button>
              ))}
            </div>
          </div>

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
              className="flex-1 min-h-12 rounded-xl border border-emerald-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={processing || !activePrescription}
              className="min-h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold flex items-center justify-center cursor-pointer transition"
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
