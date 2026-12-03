import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mic,
  PhoneCall,
  PhoneOff,
  Pill,
  Volume2,
} from 'lucide-react';
import { logDose } from '../utils/api.js';
import { stopCurrentAudio, warmUpSpeech } from '../utils/audioPlayer.js';
import {
  buildMealCallGreeting,
  getLabels,
  getLangKey,
  MEAL_WINDOWS,
} from '../utils/i18n.js';
import {
  createBrowserSpeechRecognizer,
  startSoftRingtone,
} from '../utils/speechCapture.js';

const AFFIRMATIVE_PATTERNS = [
  'haan',
  'han',
  'ha',
  'हाँ',
  'हां',
  'जी',
  'avunu',
  'అవును',
  'yes',
  'ok',
  'okay',
  'le li',
  'kha li',
  'ले ली',
  'खा ली',
  'vesukunnanu',
  'వేసుకున్నాను',
  'taken',
  'done',
];

function isAffirmativeTranscript(text) {
  const lower = String(text || '').toLowerCase().trim();
  if (!lower) return false;
  return AFFIRMATIVE_PATTERNS.some((kw) => lower.includes(kw));
}

export default function IncomingCallModal({
  open,
  onClose,
  language,
  activePrescription,
  isAwaitingCaregiverConfirm,
  onPlayAudio,
  onSafetyAlert,
  onPrescriptionUpdated,
}) {
  const labels = getLabels(language);
  const langKey = getLangKey(language);

  const [listeningConfirm, setListeningConfirm] = useState(false);
  const [logging, setLogging] = useState(false);
  const [heardText, setHeardText] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [completed, setCompleted] = useState(false);

  const stopRingtoneRef = useRef(null);
  const greetingTimerRef = useRef(null);
  const recognizerRef = useRef(null);

  const pendingItems = activePrescription?.pending_items || [];
  const nextItem = pendingItems[0] || null;
  const greetingText = buildMealCallGreeting(nextItem, language);

  function cleanupCallResources() {
    if (greetingTimerRef.current) {
      clearTimeout(greetingTimerRef.current);
      greetingTimerRef.current = null;
    }
    if (stopRingtoneRef.current) {
      stopRingtoneRef.current();
      stopRingtoneRef.current = null;
    }
    if (recognizerRef.current) {
      recognizerRef.current.cancel();
      recognizerRef.current = null;
    }
    setListeningConfirm(false);
  }

  useEffect(() => {
    if (!open) {
      cleanupCallResources();
      setHeardText('');
      setStatusMessage('');
      setCompleted(false);
      return undefined;
    }

    stopCurrentAudio();
    stopRingtoneRef.current = startSoftRingtone();

    greetingTimerRef.current = setTimeout(() => {
      greetingTimerRef.current = null;
      if (stopRingtoneRef.current) {
        stopRingtoneRef.current();
        stopRingtoneRef.current = null;
      }
      onPlayAudio({
        spokenText: greetingText,
        language,
      });
    }, 1100);

    return () => {
      cleanupCallResources();
    };
  }, [open, greetingText, language, onPlayAudio]);

  if (!open) return null;

  async function handleConfirmDoseTaken() {
    if (!activePrescription || !nextItem || isAwaitingCaregiverConfirm || logging) {
      return;
    }

    cleanupCallResources();
    setLogging(true);
    setStatusMessage('');

    try {
      const res = await logDose(
        activePrescription.id,
        nextItem.id,
        nextItem.meal_window,
        language
      );

      if (res.action === 'BLOCK_DOUBLE_DOSE') {
        onSafetyAlert({
          type: 'BLOCK_DOUBLE_DOSE',
          brandName: nextItem.brand_name,
          clinicName: activePrescription.clinic_name,
          clinicPhone: activePrescription.clinic_phone,
          previousTakenAt: res.previousTakenAt,
          spokenText: res.spokenText,
          englishSubtitle: res.message_en,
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

      setCompleted(res.action === 'DOSE_LOGGED');
      setStatusMessage(res.spokenText || res.message_en || '');
      await onPrescriptionUpdated?.();
    } catch (err) {
      setStatusMessage(err.message || 'Could not log dose.');
    } finally {
      setLogging(false);
    }
  }

  function handleListenForHaan() {
    if (!nextItem || isAwaitingCaregiverConfirm || logging) return;

    warmUpSpeech();
    cleanupCallResources();
    stopCurrentAudio();
    setHeardText('');
    setStatusMessage('');

    const isTe = langKey === 'te';
    const isEn = langKey === 'en';
    const unavailableMsg = isTe
      ? 'వాయిస్ గుర్తింపు అందుబాటులో లేదు — కింద ఆకుపచ్చ బటన్ నొక్కండి.'
      : isEn
        ? 'Voice recognition unavailable — please tap the green Mark Taken button below.'
        : 'आवाज़ पहचान उपलब्ध नहीं है — कृपया नीचे हरा बटन दबाइए।';

    const recognizer = createBrowserSpeechRecognizer({
      language,
      silenceMs: 2500,
      onInterim: (preview) => setHeardText(preview),
      onFinal: (finalText) => {
        recognizerRef.current = null;
        setListeningConfirm(false);
        setHeardText(finalText);
        if (isAffirmativeTranscript(finalText)) {
          handleConfirmDoseTaken();
        } else {
          setStatusMessage(
            isTe
              ? "దయచేసి 'అవును' చెప్పండి లేదా ఆకుపచ్చ బటన్ నొక్కండి."
              : isEn
                ? "Please say 'Yes' or tap the green Mark Taken button below."
                : "कृपया 'हाँ' बोलिए या नीचे हरा बटन दबाइए।"
          );
        }
      },
      onError: () => {
        recognizerRef.current = null;
        setListeningConfirm(false);
        setStatusMessage(unavailableMsg);
      },
    });

    if (!recognizer) {
      setStatusMessage(unavailableMsg);
      return;
    }

    try {
      recognizerRef.current = recognizer;
      setListeningConfirm(true);
      recognizer.start();
    } catch {
      recognizerRef.current = null;
      setListeningConfirm(false);
      setStatusMessage(unavailableMsg);
    }
  }

  const mealMeta = nextItem
    ? MEAL_WINDOWS[nextItem.meal_window] || MEAL_WINDOWS.AFTER_NASHTA
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex justify-center items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Proactive Meal-Time Call Simulator"
    >
      <div className="w-full max-w-[400px] rounded-3xl bg-white text-slate-900 border border-emerald-200 shadow-2xl p-5 space-y-4">
        {/* Caller Header */}
        <div className="flex flex-col items-center text-center space-y-2.5 pt-1">
          <div className="w-16 h-16 rounded-full bg-emerald-600 ring-4 ring-emerald-100 flex items-center justify-center animate-pulse shadow-md">
            <PhoneCall className="w-7 h-7 text-white" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-xl font-bold text-slate-900">{labels.callBannerTitle}</h2>
            <p className="text-xs font-medium text-slate-500">
              {labels.callBannerSub} • {activePrescription?.clinic_name || ''}
            </p>
          </div>
        </div>

        {/* Greeting Card */}
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5">
          <p className="text-base font-semibold leading-relaxed text-slate-900">
            {greetingText}
          </p>
          <button
            type="button"
            onClick={() => {
              if (stopRingtoneRef.current) {
                stopRingtoneRef.current();
                stopRingtoneRef.current = null;
              }
              onPlayAudio({ spokenText: greetingText, language });
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>Replay Greeting</span>
          </button>
        </div>

        {/* Next Pending Medicine Card */}
        {nextItem && mealMeta && (
          <div className="rounded-2xl bg-white border border-emerald-200 p-3.5 space-y-1 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-base text-slate-900">
                <Pill className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{nextItem.brand_name}</span>
              </div>
              {nextItem.strength && (
                <span className="text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  {nextItem.strength}
                </span>
              )}
            </div>
            <div className="text-xs font-medium text-slate-600">
              {langKey === 'te'
                ? `${mealMeta.label_te} • ${mealMeta.label_en}`
                : langKey === 'en'
                  ? mealMeta.label_en
                  : `${mealMeta.label_hi} • ${mealMeta.label_en}`}
            </div>
          </div>
        )}

        {isAwaitingCaregiverConfirm && (
          <div className="rounded-xl bg-amber-50 text-amber-950 border border-amber-300 p-3 text-xs font-semibold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{labels.voiceCaregiverLockNote}</span>
          </div>
        )}

        {heardText && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-900 text-center">
            Heard: “{heardText}”
          </div>
        )}

        {statusMessage && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm font-semibold text-emerald-900 text-center">
            {statusMessage}
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2.5">
          {nextItem && !completed && (
            <>
              <button
                type="button"
                disabled={isAwaitingCaregiverConfirm || logging}
                onClick={handleConfirmDoseTaken}
                className="w-full min-h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white px-4 py-3 flex items-center justify-center gap-2.5 cursor-pointer disabled:cursor-not-allowed shadow-sm transition"
              >
                {logging ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
                <div className="text-left">
                  <div className="text-base font-bold leading-snug">
                    {labels.callTapTaken}
                  </div>
                  <div className="text-xs font-medium text-emerald-100">
                    {labels.callTapTakenSub}
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={isAwaitingCaregiverConfirm || logging || listeningConfirm}
                onClick={handleListenForHaan}
                className="w-full min-h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2.5 flex items-center justify-center gap-2.5 cursor-pointer shadow-sm transition"
              >
                <Mic className="w-5 h-5" />
                <div className="text-left">
                  <div className="text-sm font-bold leading-snug">
                    {listeningConfirm
                      ? labels.callListeningConfirm
                      : labels.callSpeakConfirm}
                  </div>
                  <div className="text-xs font-medium text-emerald-100">
                    {labels.callSpeakConfirmSub}
                  </div>
                </div>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              cleanupCallResources();
              stopCurrentAudio();
              onClose();
            }}
            className="w-full min-h-12 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <PhoneOff className="w-4 h-4 text-rose-600" />
            <span>
              {labels.callDismiss} ({labels.callDismissSub})
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
