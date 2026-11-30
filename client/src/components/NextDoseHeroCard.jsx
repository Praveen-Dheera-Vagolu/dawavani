import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coffee,
  Loader2,
  Moon,
  Phone,
  Sun,
  Sunrise,
  Volume2,
} from 'lucide-react';
import PillGraphic from './PillGraphic.jsx';
import {
  buildNativeCardSpeech,
  formatISTTime,
  getLabels,
  getLangKey,
  MEAL_WINDOWS,
} from '../utils/i18n.js';

function getWindowDisplay(mealWindow, labels, langKey) {
  switch (mealWindow) {
    case 'BEFORE_NASHTA':
      return {
        Icon: Sunrise,
        time: labels.heroTimeMorningBefore,
        badgeBg: 'bg-amber-100 text-amber-900 border-amber-200',
        mealLabel:
          langKey === 'te'
            ? MEAL_WINDOWS.BEFORE_NASHTA.label_te
            : langKey === 'en'
              ? MEAL_WINDOWS.BEFORE_NASHTA.label_en
              : MEAL_WINDOWS.BEFORE_NASHTA.label_hi,
        mealSub: MEAL_WINDOWS.BEFORE_NASHTA.label_en,
      };
    case 'AFTER_NASHTA':
      return {
        Icon: Coffee,
        time: labels.heroTimeMorningAfter,
        badgeBg: 'bg-emerald-100 text-emerald-900 border-emerald-200',
        mealLabel:
          langKey === 'te'
            ? MEAL_WINDOWS.AFTER_NASHTA.label_te
            : langKey === 'en'
              ? MEAL_WINDOWS.AFTER_NASHTA.label_en
              : MEAL_WINDOWS.AFTER_NASHTA.label_hi,
        mealSub: MEAL_WINDOWS.AFTER_NASHTA.label_en,
      };
    case 'AFTER_DOPAHAR':
    case 'BEFORE_DOPAHAR':
      return {
        Icon: Sun,
        time: labels.heroTimeLunch,
        badgeBg: 'bg-yellow-100 text-amber-900 border-amber-200',
        mealLabel:
          langKey === 'te'
            ? MEAL_WINDOWS[mealWindow].label_te
            : langKey === 'en'
              ? MEAL_WINDOWS[mealWindow].label_en
              : MEAL_WINDOWS[mealWindow].label_hi,
        mealSub: MEAL_WINDOWS[mealWindow].label_en,
      };
    case 'AFTER_RAAT':
    case 'BEFORE_RAAT':
    case 'BEDTIME':
      return {
        Icon: Moon,
        time: mealWindow === 'BEDTIME' ? labels.heroTimeBedtime : labels.heroTimeDinner,
        badgeBg: 'bg-indigo-100 text-indigo-900 border-indigo-200',
        mealLabel:
          langKey === 'te'
            ? MEAL_WINDOWS[mealWindow].label_te
            : langKey === 'en'
              ? MEAL_WINDOWS[mealWindow].label_en
              : MEAL_WINDOWS[mealWindow].label_hi,
        mealSub: MEAL_WINDOWS[mealWindow].label_en,
      };
    default:
      return {
        Icon: AlertTriangle,
        time: 'Verify',
        badgeBg: 'bg-rose-100 text-rose-900 border-rose-200',
        mealLabel:
          langKey === 'te'
            ? MEAL_WINDOWS.UNRESOLVED.label_te
            : langKey === 'en'
              ? MEAL_WINDOWS.UNRESOLVED.label_en
              : MEAL_WINDOWS.UNRESOLVED.label_hi,
        mealSub: MEAL_WINDOWS.UNRESOLVED.label_en,
      };
  }
}

export default function NextDoseHeroCard({
  prescription,
  language,
  awaitingCaregiverConfirm,
  loggingItemId,
  onPlayAudio,
  onLogDose,
}) {
  if (!prescription) return null;

  const labels = getLabels(language);
  const langKey = getLangKey(language);
  const isTelugu = langKey === 'te';
  const isEnglish = langKey === 'en';

  const items = prescription.regimen_items || [];
  const pendingSafe = prescription.pending_items || [];
  const heroItem = pendingSafe[0] || items[0] || null;
  if (!heroItem) return null;

  const isBlocked = heroItem.status === 'NEEDS_VERIFICATION';
  const doseLogs = Array.isArray(heroItem.dose_logs) ? heroItem.dose_logs : [];
  const matchingLog =
    doseLogs.find((l) => l.meal_window === heroItem.meal_window) || doseLogs[0] || null;

  const win = getWindowDisplay(heroItem.meal_window, labels, langKey);
  const MealIcon = win.Icon;
  const isLogging = loggingItemId === heroItem.id;
  const nativeSpeech = buildNativeCardSpeech(
    heroItem,
    language,
    prescription.clinic_phone
  );

  const primaryInstruction = isTelugu
    ? heroItem.instruction_te || heroItem.instruction_en
    : isEnglish
      ? heroItem.instruction_en
      : heroItem.instruction_hi || heroItem.instruction_en;

  const cleanTel = prescription.clinic_phone
    ? String(prescription.clinic_phone).replace(/[^\d+]/g, '')
    : '';

  return (
    <section
      aria-label="Next Dose Hero"
      className={`animate-card-enter rounded-3xl border-2 p-4 space-y-3.5 shadow-md ${
        isBlocked
          ? 'border-rose-300 bg-gradient-to-br from-rose-50 via-white to-rose-50/60'
          : matchingLog
            ? 'border-emerald-300 bg-gradient-to-br from-emerald-50/70 via-white to-emerald-50/60'
            : 'border-emerald-300 bg-gradient-to-br from-white via-emerald-50/50 to-emerald-50/30'
      }`}
    >
      {/* Top Pill Row: Next Dose Heading + Time Badge */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-900 bg-emerald-100 border border-emerald-200 px-3 py-1 rounded-full">
          <MealIcon className="w-3.5 h-3.5 text-emerald-700" />
          <span>{labels.heroHeading}</span>
        </span>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${win.badgeBg}`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{win.time}</span>
        </span>
      </div>

      {/* Main Meal Cue + Medicine + Visual Pill */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="text-xl font-extrabold text-slate-900 leading-tight">
              {heroItem.brand_name}
            </h2>
            {heroItem.strength && (
              <span className="text-xs font-bold text-emerald-800 bg-white border border-emerald-200 px-2.5 py-0.5 rounded-full">
                {heroItem.strength}
              </span>
            )}
          </div>

          <div className="text-sm font-bold text-emerald-900 leading-snug">
            {win.mealLabel}
            {!isEnglish && (
              <span className="block text-xs font-medium text-slate-500">
                {win.mealSub}
              </span>
            )}
          </div>

          <p className="text-sm font-semibold text-slate-800 leading-relaxed pt-0.5">
            {primaryInstruction}
          </p>
          {!isEnglish && heroItem.instruction_en && primaryInstruction !== heroItem.instruction_en && (
            <p className="text-xs font-medium text-slate-500 leading-snug">
              {heroItem.instruction_en}
            </p>
          )}
        </div>

        <PillGraphic appearance={heroItem.appearance} size="lg" />
      </div>

      {/* Giant Accessible Action Row (>= 60px touch targets) */}
      <div className="grid grid-cols-5 gap-2.5 pt-1">
        <button
          type="button"
          onClick={() =>
            onPlayAudio({
              spokenText: nativeSpeech,
              language,
            })
          }
          className="col-span-2 min-h-16 rounded-2xl bg-white hover:bg-emerald-50 active:scale-95 border-2 border-emerald-600 text-emerald-800 px-3 py-2 flex flex-col items-center justify-center gap-1 cursor-pointer shadow-sm transition"
          aria-label={`Listen to ${heroItem.brand_name}`}
        >
          <Volume2 className="w-6 h-6 text-emerald-600" />
          <span className="text-xs font-bold leading-none">{labels.listen}</span>
        </button>

        {isBlocked ? (
          <a
            href={cleanTel ? `tel:${cleanTel}` : undefined}
            className="col-span-3 min-h-16 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 flex items-center justify-center gap-2 font-bold text-sm shadow-sm transition"
          >
            <Phone className="w-5 h-5" />
            <span>{labels.callClinic}</span>
          </a>
        ) : !matchingLog ? (
          <button
            type="button"
            disabled={awaitingCaregiverConfirm || isLogging}
            onClick={() => onLogDose(heroItem)}
            className="col-span-3 min-h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 disabled:bg-slate-200 disabled:text-slate-500 text-white px-4 py-2 flex items-center justify-center gap-2.5 font-bold text-base cursor-pointer disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 transition"
          >
            {isLogging ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-6 h-6" />
            )}
            <span>{labels.markTaken}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isLogging}
            onClick={() => onLogDose(heroItem)}
            className="col-span-3 min-h-16 rounded-2xl bg-emerald-100 hover:bg-emerald-200 border-2 border-emerald-400 text-emerald-950 px-3 py-2 flex items-center justify-center gap-2 font-bold text-sm cursor-pointer animate-celebrate-pop transition"
            title={labels.logAgainTest}
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="text-left leading-tight">
              <div>{labels.takenTodayAt}</div>
              <div className="text-xs font-semibold text-emerald-800">
                {formatISTTime(matchingLog.taken_at)}
              </div>
            </div>
          </button>
        )}
      </div>
    </section>
  );
}
