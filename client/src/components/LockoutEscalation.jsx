import { AlertTriangle, Phone, ShieldAlert, Volume2, X } from 'lucide-react';
import { formatISTTime, getLabels } from '../utils/i18n.js';

export default function LockoutEscalation({
  type,
  language,
  brandName,
  clinicName,
  clinicPhone,
  ocrConfidence,
  riskTier,
  previousTakenAt,
  spokenText,
  englishSubtitle,
  onPlayAudio,
  onDismiss,
}) {
  const labels = getLabels(language);

  if (type === 'BLOCK_DOUBLE_DOSE') {
    const formattedTime = previousTakenAt ? formatISTTime(previousTakenAt) : '';

    return (
      <div
        role="alert"
        className="bg-red-600 text-white rounded-3xl p-4 shadow-md border-2 border-red-700 space-y-3 animate-alert-glow animate-card-enter"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-white" />
            </div>
            <div className="space-y-0.5">
              <h3 className="text-lg font-bold leading-snug">
                {labels.doubleDoseHeader}
              </h3>
              <p className="text-xs font-bold tracking-wide text-red-100 uppercase">
                {labels.doubleDoseHeaderEn}
              </p>
            </div>
          </div>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="p-2 rounded-xl bg-red-700 hover:bg-red-800 text-white cursor-pointer"
              aria-label="Dismiss lockout warning"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {(brandName || formattedTime) && (
          <div className="rounded-xl bg-red-700/80 border border-red-400 px-3.5 py-2.5 text-sm font-semibold">
            {brandName ? `${brandName} • ` : ''}
            {formattedTime
              ? `${labels.takenTodaySub} ${formattedTime}`
              : 'Already logged today'}
          </div>
        )}

        <div className="space-y-1">
          <p className="text-base font-semibold leading-relaxed">{spokenText}</p>
          {englishSubtitle && (
            <p className="text-xs font-medium text-red-100">{englishSubtitle}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onPlayAudio}
          className="w-full min-h-12 rounded-xl bg-white text-red-700 hover:bg-red-50 px-4 py-2.5 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
        >
          <Volume2 className="w-5 h-5" />
          <span>Replay Warning Audio</span>
        </button>
      </div>
    );
  }

  const cleanTel = clinicPhone ? String(clinicPhone).replace(/[^\d+]/g, '') : '';
  const reasonParts = [];
  if (typeof ocrConfidence === 'number') {
    reasonParts.push(`OCR Clarity: ${ocrConfidence}%`);
  }
  if (riskTier === 'HIGH') {
    reasonParts.push('High-Risk Medication');
  }

  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-rose-950 leading-snug">
              {labels.needsVerificationTitle}
            </h3>
            <p className="text-xs font-medium text-rose-800">
              {labels.needsVerificationSub}
            </p>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="p-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-900 cursor-pointer"
            aria-label="Dismiss clinic call alert"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {reasonParts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {reasonParts.map((reason) => (
            <span
              key={reason}
              className="text-xs font-bold bg-white border border-rose-200 text-rose-800 px-2.5 py-1 rounded-full"
            >
              {reason}
            </span>
          ))}
        </div>
      )}

      <div className="rounded-xl bg-white border border-rose-200 p-3.5 space-y-1">
        <p className="text-base font-semibold text-slate-900 leading-relaxed">
          {spokenText}
        </p>
        {englishSubtitle && (
          <p className="text-xs font-medium text-slate-500">{englishSubtitle}</p>
        )}
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onPlayAudio}
          className="w-full min-h-12 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-900 px-4 py-2.5 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-5 h-5 text-rose-600" />
          <span>
            {labels.listen} ({labels.listenSub})
          </span>
        </button>

        {clinicPhone ? (
          <a
            href={`tel:${cleanTel}`}
            className="w-full min-h-16 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-3 flex items-center justify-center gap-3 shadow-sm transition"
          >
            <Phone className="w-5 h-5 shrink-0" />
            <div className="text-left">
              <div className="text-base font-bold leading-snug">
                {labels.callClinic} • {clinicPhone}
              </div>
              <div className="text-xs font-medium text-rose-100">
                {clinicName || 'Clinic'} ({labels.callClinicSub})
              </div>
            </div>
          </a>
        ) : (
          <div className="w-full min-h-16 rounded-2xl bg-rose-600 text-white px-4 py-3 flex items-center justify-center gap-2 font-bold text-base">
            <Phone className="w-5 h-5" />
            <span>
              {labels.callClinic} ({clinicName || labels.callClinicSub})
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
