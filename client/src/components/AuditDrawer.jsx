import { ClipboardList, Loader2, RotateCcw, X } from 'lucide-react';
import { formatISTTime, getLabels } from '../utils/i18n.js';

const EVENT_BADGES = {
  DOUBLE_DOSE_BLOCK: 'bg-red-50 text-red-800 border-red-200',
  LOW_CONFIDENCE_REFUSAL: 'bg-rose-50 text-rose-800 border-rose-200',
  STRIP_MISMATCH: 'bg-amber-50 text-amber-900 border-amber-300',
  SIDE_EFFECT_ESCALATION: 'bg-red-50 text-red-800 border-red-200',
  NOISE_RETRY: 'bg-slate-100 text-slate-700 border-slate-200',
  SAMPLE_SEEDED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

function formatEventDetails(details) {
  if (!details) return '';
  try {
    const parsed = typeof details === 'string' ? JSON.parse(details) : details;
    if (parsed.brand_name && parsed.meal_window) {
      return `${parsed.brand_name} • ${parsed.meal_window}`;
    }
    if (parsed.detected_salt) {
      return `Detected strip salt: ${parsed.detected_salt}`;
    }
    if (parsed.brand_name) {
      return parsed.brand_name;
    }
    if (parsed.sample_key) {
      return `${parsed.sample_key} (${parsed.items_count || 0} meds)`;
    }
    return JSON.stringify(parsed);
  } catch {
    return String(details);
  }
}

export default function AuditDrawer({
  open,
  onClose,
  language,
  prescription,
  events,
  loading,
  resetting,
  onReset,
}) {
  if (!open) return null;

  const labels = getLabels(language);
  const items = prescription?.regimen_items || [];
  const loggedCount = items.reduce(
    (sum, item) => sum + (Array.isArray(item.dose_logs) ? item.dose_logs.length : 0),
    0
  );
  const pendingCount = prescription?.pending_items?.length ?? 0;
  const newestFirstEvents = [...(events || [])].reverse();

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[2px] flex justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Caregiver Audit Log"
    >
      <div className="w-full max-w-[430px] bg-white h-full flex flex-col shadow-2xl border-x border-emerald-100">
        {/* Drawer Header */}
        <div className="bg-white border-b border-emerald-100 px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 leading-snug">
                {labels.auditTitle}
              </h2>
              <p className="text-xs font-medium text-slate-500">{labels.auditSub}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-slate-700 cursor-pointer"
            aria-label="Close audit drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="p-4 bg-emerald-50/40 border-b border-emerald-100 space-y-3">
          <div className="text-sm font-bold text-slate-900">
            {prescription ? `${prescription.clinic_name} — ${prescription.label}` : 'No Prescription'}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white border border-emerald-200 p-3.5 shadow-sm">
              <div className="text-xs font-semibold text-emerald-800">Logged Today</div>
              <div className="text-xl font-bold text-emerald-950 mt-0.5">
                {loggedCount}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-emerald-200 p-3.5 shadow-sm">
              <div className="text-xs font-semibold text-emerald-800">Pending Safe Doses</div>
              <div className="text-xl font-bold text-emerald-950 mt-0.5">
                {pendingCount}
              </div>
            </div>
          </div>
        </div>

        {/* Events List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-white">
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
              <span>Loading audit events...</span>
            </div>
          ) : newestFirstEvents.length === 0 ? (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5 text-center text-sm font-semibold text-slate-600">
              No safety or audit events logged yet for this prescription.
            </div>
          ) : (
            newestFirstEvents.map((ev) => {
              const badgeClass =
                EVENT_BADGES[ev.event_type] ||
                'bg-slate-100 text-slate-800 border-slate-200';
              const detailText = formatEventDetails(ev.details);

              return (
                <div
                  key={ev.id}
                  className="rounded-2xl border border-emerald-100 bg-white p-3.5 space-y-1.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${badgeClass}`}
                    >
                      {ev.event_type}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {formatISTTime(ev.created_at)}
                    </span>
                  </div>
                  {detailText && (
                    <p className="text-xs font-semibold text-slate-700 break-words">
                      {detailText}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Reset Footer */}
        <div className="p-4 bg-white border-t border-emerald-100">
          <button
            type="button"
            disabled={!prescription || resetting}
            onClick={() => prescription && onReset(prescription.id)}
            className="w-full min-h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-3 flex items-center justify-center gap-2.5 cursor-pointer shadow-sm transition"
          >
            {resetting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <RotateCcw className="w-5 h-5" />
            )}
            <div className="text-left">
              <div className="text-sm font-bold leading-snug">
                {labels.resetBtn}
              </div>
              <div className="text-xs font-medium text-emerald-100">
                {labels.resetBtnSub}
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
