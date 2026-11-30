import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  Coffee,
  Loader2,
  Moon,
  RotateCcw,
  Sun,
  Sunrise,
  Volume2,
} from 'lucide-react';
import LockoutEscalation from './LockoutEscalation.jsx';
import {
  buildNativeCardSpeech,
  formatISTTime,
  getLabels,
  getLangKey,
  MEAL_WINDOWS,
  STATUS_LABELS,
  TIMING_SOURCE_LABELS,
} from '../utils/i18n.js';

const MEAL_ICONS = {
  Sunrise,
  Coffee,
  Sun,
  Moon,
  BedDouble,
  AlertTriangle,
};

function getMealSceneMeta(mealWindow, langKey) {
  switch (mealWindow) {
    case 'BEFORE_NASHTA':
      return {
        emoji: '🌅',
        sceneHint:
          langKey === 'te'
            ? 'టీ / టిఫిన్ కు ముందు'
            : langKey === 'en'
              ? 'Before Morning Tea'
              : 'सुबह चाय से पहले',
        bannerClasses: 'bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200 text-amber-950',
        badgeClasses: 'bg-amber-100 text-amber-800',
      };
    case 'AFTER_NASHTA':
      return {
        emoji: '☕',
        sceneHint:
          langKey === 'te'
            ? 'ఉదయం టిఫిన్ తర్వాత'
            : langKey === 'en'
              ? 'After Breakfast'
              : 'नाश्ते के बाद',
        bannerClasses: 'bg-gradient-to-r from-sky-50 to-cyan-50 border-sky-200 text-slate-900',
        badgeClasses: 'bg-sky-100 text-sky-800',
      };
    case 'AFTER_DOPAHAR':
      return {
        emoji: '☀️',
        sceneHint:
          langKey === 'te'
            ? 'మధ్యాహ్నం భోజనం తర్వాత'
            : langKey === 'en'
              ? 'After Lunch'
              : 'दोपहर खाने के बाद',
        bannerClasses: 'bg-gradient-to-r from-yellow-50 to-amber-50 border-amber-200 text-slate-900',
        badgeClasses: 'bg-amber-100 text-amber-800',
      };
    case 'AFTER_RAAT':
    case 'BEDTIME':
      return {
        emoji: '🌙',
        sceneHint:
          langKey === 'te'
            ? 'రాత్రి భోజనం / నిద్ర ముందు'
            : langKey === 'en'
              ? 'Night / Bedtime'
              : 'रात सोने से पहले',
        bannerClasses: 'bg-gradient-to-r from-indigo-50 to-sky-50 border-indigo-200 text-slate-900',
        badgeClasses: 'bg-indigo-100 text-indigo-800',
      };
    default:
      return {
        emoji: '💊',
        sceneHint: '',
        bannerClasses: 'bg-sky-50/70 border-sky-200 text-slate-900',
        badgeClasses: 'bg-sky-100 text-sky-700',
      };
  }
}

/**
 * Renders a simple color-matched tablet/capsule visual so elderly users
 * immediately recognize the medicine by shape and color.
 */
function VisualPillBadge({ appearance = '' }) {
  const lower = String(appearance || '').toLowerCase();
  const isCapsule = lower.includes('capsule');

  let fillA = '#f8fafc';
  let fillB = '#e2e8f0';
  let stroke = '#94a3b8';

  if (lower.includes('yellow') || lower.includes('peeli')) {
    fillA = '#facc15';
    fillB = '#fef08a';
    stroke = '#ca8a04';
  } else if (lower.includes('pink') || lower.includes('gulabi')) {
    fillA = '#f472b6';
    fillB = '#fbcfe8';
    stroke = '#db2777';
  } else if (lower.includes('blue')) {
    fillA = '#38bdf8';
    fillB = '#bae6fd';
    stroke = '#0284c7';
  }

  return (
    <div
      className="w-12 h-12 rounded-2xl bg-sky-50/80 border border-sky-200 flex items-center justify-center shrink-0 shadow-xs"
      title={appearance || 'Medicine pill'}
    >
      {isCapsule ? (
        <svg viewBox="0 0 40 24" className="w-8 h-5 animate-float-gentle" aria-hidden="true">
          <rect x="2" y="4" width="36" height="16" rx="8" fill={fillB} stroke={stroke} strokeWidth="2" />
          <path d="M10 4 H20 V20 H10 A8 8 0 0 1 10 4 Z" fill={fillA} stroke={stroke} strokeWidth="2" />
        </svg>
      ) : (
        <svg viewBox="0 0 32 32" className="w-7 h-7 animate-float-gentle" aria-hidden="true">
          <circle cx="16" cy="16" r="11" fill={fillA} stroke={stroke} strokeWidth="2" />
          <line x1="8" y1="16" x2="24" y2="16" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

export default function MedicineCard({
  item,
  language,
  clinicName,
  clinicPhone,
  awaitingCaregiverConfirm,
  loggingItemId,
  onPlayAudio,
  onLogDose,
}) {
  const labels = getLabels(language);
  const langKey = getLangKey(language);
  const isTelugu = langKey === 'te';
  const isEnglish = langKey === 'en';

  const statusMeta = STATUS_LABELS[item.status] || STATUS_LABELS.VERIFIED;
  const mealMeta = MEAL_WINDOWS[item.meal_window] || MEAL_WINDOWS.UNRESOLVED;
  const sceneMeta = getMealSceneMeta(item.meal_window, langKey);
  const timingMeta =
    TIMING_SOURCE_LABELS[item.timing_source] || TIMING_SOURCE_LABELS.PRESCRIPTION;
  const MealIcon = MEAL_ICONS[mealMeta.icon] || Sun;

  const nativeSpeech = buildNativeCardSpeech(item, language, clinicPhone);

  if (item.status === 'NEEDS_VERIFICATION') {
    return (
      <article className="animate-card-enter rounded-3xl border-2 border-rose-300 bg-white p-4 space-y-3 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <VisualPillBadge appearance={item.appearance} />
            <div className="space-y-1 min-w-0">
              <h3 className="text-lg font-bold text-slate-900 leading-snug">
                {item.brand_name}{' '}
                {item.strength && (
                  <span className="text-sm font-semibold text-slate-600">
                    ({item.strength})
                  </span>
                )}
              </h3>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {item.salt_name}
              </p>
              {item.appearance && (
                <span className="inline-block text-xs font-medium bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
                  {item.appearance}
                </span>
              )}
            </div>
          </div>

          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${statusMeta.classes}`}
          >
            {statusMeta.label_en}
          </span>
        </div>

        <LockoutEscalation
          type="CALL_CLINIC"
          language={language}
          brandName={item.brand_name}
          clinicName={clinicName}
          clinicPhone={clinicPhone}
          ocrConfidence={item.ocr_confidence}
          riskTier={item.risk_tier}
          spokenText={nativeSpeech}
          englishSubtitle={item.instruction_en}
          onPlayAudio={() =>
            onPlayAudio({
              spokenText: nativeSpeech,
              language,
            })
          }
        />
      </article>
    );
  }

  const doseLogs = Array.isArray(item.dose_logs) ? item.dose_logs : [];
  const matchingLog =
    doseLogs.find((l) => l.meal_window === item.meal_window) || doseLogs[0] || null;
  const isLogging = loggingItemId === item.id;
  const localizedInstruction = isTelugu
    ? item.instruction_te || item.instruction_en
    : isEnglish
      ? item.instruction_en
      : item.instruction_hi || item.instruction_en;

  return (
    <article
      className={`animate-card-enter rounded-3xl border-2 p-4 space-y-3.5 shadow-sm transition-colors ${
        matchingLog
          ? 'border-emerald-300 bg-emerald-50/20'
          : 'border-sky-100 bg-white'
      }`}
    >
      {/* Top Row: Visual Pill Illustration + Brand + Giant Listen Button */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <VisualPillBadge appearance={item.appearance} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-lg font-bold text-slate-900 leading-snug">
                {item.brand_name}
              </h3>
              {item.strength && (
                <span className="text-xs font-bold text-sky-800 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
                  {item.strength}
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide truncate">
              {item.salt_name}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {item.appearance && (
                <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full">
                  {item.appearance}
                </span>
              )}
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${statusMeta.classes}`}
              >
                {isTelugu
                  ? statusMeta.label_te
                  : isEnglish
                    ? statusMeta.label_en
                    : statusMeta.label_hi}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onPlayAudio({
              spokenText: nativeSpeech,
              language,
            })
          }
          className="min-h-16 min-w-[88px] rounded-2xl bg-sky-600 hover:bg-sky-700 active:scale-95 text-white px-3 py-2 flex flex-col items-center justify-center gap-1 shrink-0 cursor-pointer shadow-sm transition"
          aria-label={`Listen to instructions for ${item.brand_name}`}
        >
          <Volume2 className="w-6 h-6 text-white" />
          <span className="text-xs font-bold leading-none">{labels.listen}</span>
          {!isEnglish && (
            <span className="text-[11px] font-medium text-sky-100 leading-none">
              {labels.listenSub}
            </span>
          )}
        </button>
      </div>

      {/* Visual Meal-Time Scene Card */}
      <div className={`rounded-2xl border p-3.5 space-y-2.5 ${sceneMeta.bannerClasses}`}>
        <div className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-xl ${sceneMeta.badgeClasses}`}>
            <span role="img" aria-hidden="true">
              {sceneMeta.emoji}
            </span>
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-base font-bold leading-snug flex items-center gap-1.5">
              <MealIcon className="w-4 h-4 shrink-0 opacity-80" />
              <span>
                {isTelugu ? mealMeta.label_te : isEnglish ? mealMeta.label_en : mealMeta.label_hi}
              </span>
            </div>
            {!isEnglish && (
              <div className="text-xs font-medium text-slate-600">{mealMeta.label_en}</div>
            )}
          </div>
        </div>

        <div>
          <span
            className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${timingMeta.classes}`}
          >
            {isEnglish
              ? timingMeta.label_en
              : `${timingMeta.label_en} • ${isTelugu ? timingMeta.label_te : timingMeta.label_hi}`}
          </span>
        </div>
      </div>

      {/* LASA Guardrail Box */}
      {item.status === 'LASA_WARNING' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-amber-950">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="text-sm font-bold">{labels.lasaTitle}</div>
            <div className="text-xs font-medium text-amber-900">{labels.lasaSub}</div>
          </div>
        </div>
      )}

      {/* Localized Instruction + Food Warning */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
        <p className="text-base font-semibold text-slate-900 leading-relaxed">
          {localizedInstruction}
        </p>
        {item.instruction_en && localizedInstruction !== item.instruction_en && (
          <p className="text-xs font-medium text-slate-500">{item.instruction_en}</p>
        )}
      </div>

      {item.food_warning && (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-950 leading-normal flex items-start gap-2">
          <span aria-hidden="true">⚠️</span>
          <span>{item.food_warning}</span>
        </div>
      )}

      {/* Dose Action Footer */}
      <div className="pt-1 space-y-2.5">
        {!matchingLog ? (
          <button
            type="button"
            disabled={awaitingCaregiverConfirm || isLogging}
            onClick={() => onLogDose(item)}
            className="w-full min-h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500 text-white px-4 py-3 flex items-center justify-center gap-3 cursor-pointer disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 transition"
          >
            {isLogging ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <CheckCircle2 className="w-6 h-6" />
            )}
            <div className="text-left">
              <div className="text-base font-bold leading-snug">
                {labels.markTaken}
              </div>
              <div className="text-xs font-medium opacity-90">
                {awaitingCaregiverConfirm
                  ? 'Confirm Caregiver Review above first'
                  : labels.markTakenSub}
              </div>
            </div>
          </button>
        ) : (
          <div className="space-y-2.5 animate-celebrate-pop">
            <div className="w-full min-h-14 rounded-2xl bg-emerald-100 border border-emerald-300 text-emerald-950 px-4 py-2.5 flex items-center justify-center gap-2 font-bold text-sm shadow-xs">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>
                ✅ {labels.takenTodayAt} {formatISTTime(matchingLog.taken_at)}
              </span>
            </div>

            <button
              type="button"
              disabled={isLogging}
              onClick={() => onLogDose(item)}
              className="w-full min-h-14 rounded-2xl border-2 border-rose-300 bg-white hover:bg-rose-50 active:scale-[0.98] text-rose-700 px-4 py-2.5 flex items-center justify-center gap-2.5 cursor-pointer transition"
            >
              {isLogging ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <RotateCcw className="w-5 h-5" />
              )}
              <div className="text-left">
                <div className="text-sm font-bold leading-snug">
                  {labels.logAgainTest}
                </div>
                <div className="text-xs font-medium text-rose-600">
                  {labels.logAgainTestSub}
                </div>
              </div>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
