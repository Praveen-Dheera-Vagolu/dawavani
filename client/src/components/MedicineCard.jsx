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
  const timingMeta =
    TIMING_SOURCE_LABELS[item.timing_source] || TIMING_SOURCE_LABELS.PRESCRIPTION;
  const MealIcon = MEAL_ICONS[mealMeta.icon] || Sun;

  const nativeSpeech = buildNativeCardSpeech(item, language, clinicPhone);

  if (item.status === 'NEEDS_VERIFICATION') {
    return (
      <article className="rounded-2xl border border-rose-300 bg-white p-4 space-y-3 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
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
    <article className="rounded-2xl border border-sky-100 bg-white p-4 space-y-3 shadow-sm">
      {/* Top Row: Brand, Salt, Appearance & Listen Button */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-slate-900 leading-snug">
              {item.brand_name}
            </h3>
            {item.strength && (
              <span className="text-xs font-semibold text-sky-800 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
                {item.strength}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            {item.salt_name}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {item.appearance && (
              <span className="text-xs font-medium bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
                {item.appearance}
              </span>
            )}
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusMeta.classes}`}
            >
              {isTelugu
                ? statusMeta.label_te
                : isEnglish
                  ? statusMeta.label_en
                  : statusMeta.label_hi}
            </span>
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
          className="min-h-16 min-w-[84px] rounded-2xl bg-sky-600 hover:bg-sky-700 text-white px-3 py-2 flex flex-col items-center justify-center gap-1 shrink-0 cursor-pointer shadow-sm transition"
          aria-label={`Listen to instructions for ${item.brand_name}`}
        >
          <Volume2 className="w-5 h-5 text-white" />
          <span className="text-xs font-bold leading-none">{labels.listen}</span>
          <span className="text-xs font-medium text-sky-100 leading-none">
            {labels.listenSub}
          </span>
        </button>
      </div>

      {/* Meal Window Banner + Timing Source Pill */}
      <div className={`rounded-xl border p-3.5 space-y-2.5 ${mealMeta.bg}`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${mealMeta.badge}`}>
            <MealIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-base font-bold leading-snug">
              {isTelugu ? mealMeta.label_te : isEnglish ? mealMeta.label_en : mealMeta.label_hi}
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
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
        <p className="text-base font-semibold text-slate-900 leading-relaxed">
          {localizedInstruction}
        </p>
        {item.instruction_en && localizedInstruction !== item.instruction_en && (
          <p className="text-xs font-medium text-slate-500">{item.instruction_en}</p>
        )}
      </div>

      {item.food_warning && (
        <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-950 leading-normal">
          {item.food_warning}
        </div>
      )}

      {/* Dose Action Footer */}
      <div className="pt-1 space-y-2.5">
        {!matchingLog ? (
          <button
            type="button"
            disabled={awaitingCaregiverConfirm || isLogging}
            onClick={() => onLogDose(item)}
            className="w-full min-h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white px-4 py-3 flex items-center justify-center gap-3 cursor-pointer disabled:cursor-not-allowed shadow-sm transition"
          >
            {isLogging ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-5 h-5" />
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
          <div className="space-y-2.5">
            <div className="w-full min-h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 px-3.5 py-2.5 flex items-center justify-center gap-2 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                {labels.takenTodayAt} {formatISTTime(matchingLog.taken_at)}
              </span>
            </div>

            <button
              type="button"
              disabled={isLogging}
              onClick={() => onLogDose(item)}
              className="w-full min-h-16 rounded-2xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 px-4 py-2.5 flex items-center justify-center gap-2.5 cursor-pointer transition"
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
