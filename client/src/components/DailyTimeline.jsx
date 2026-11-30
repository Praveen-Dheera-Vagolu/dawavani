import { CheckCircle2, Clock } from 'lucide-react';
import { getLabels, getLangKey } from '../utils/i18n.js';

function getSlotStatus(items, windowSet) {
  const slotItems = items.filter((item) => windowSet.has(item.meal_window));
  if (slotItems.length === 0) {
    return { count: 0, state: 'empty', label: '' };
  }
  const safeItems = slotItems.filter((i) => i.status !== 'NEEDS_VERIFICATION');
  const loggedCount = safeItems.filter(
    (i) => Array.isArray(i.dose_logs) && i.dose_logs.length > 0
  ).length;
  if (safeItems.length > 0 && loggedCount === safeItems.length) {
    return { count: slotItems.length, state: 'done', label: slotItems[0].brand_name };
  }
  if (slotItems.some((i) => i.status === 'NEEDS_VERIFICATION')) {
    return { count: slotItems.length, state: 'blocked', label: slotItems[0].brand_name };
  }
  return { count: slotItems.length, state: 'pending', label: slotItems[0].brand_name };
}

export default function DailyTimeline({ prescription, language, onSelectSlot }) {
  const labels = getLabels(language);
  const langKey = getLangKey(language);
  const items = prescription?.regimen_items || [];

  const morning = getSlotStatus(items, new Set(['BEFORE_NASHTA', 'AFTER_NASHTA']));
  const lunch = getSlotStatus(items, new Set(['BEFORE_DOPAHAR', 'AFTER_DOPAHAR']));
  const dinner = getSlotStatus(
    items,
    new Set(['BEFORE_RAAT', 'AFTER_RAAT', 'BEDTIME'])
  );

  const slots = [
    {
      key: 'morning',
      emoji: '☕🌅',
      title: labels.timelineMorning,
      sub: langKey === 'en' ? '7:30 – 9:00 AM' : labels.timelineMorningSub,
      status: morning,
    },
    {
      key: 'lunch',
      emoji: '🍛☀️',
      title: labels.timelineLunch,
      sub: langKey === 'en' ? '1:00 – 2:00 PM' : labels.timelineLunchSub,
      status: lunch,
    },
    {
      key: 'dinner',
      emoji: '🪔🌙',
      title: labels.timelineDinner,
      sub: langKey === 'en' ? '8:00 – 9:30 PM' : labels.timelineDinnerSub,
      status: dinner,
    },
  ];

  return (
    <section
      aria-label="Daily Medication Timeline"
      className="rounded-3xl border border-emerald-200 bg-white p-4 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">{labels.timelineTitle}</h3>
        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
          {items.length} Meds
        </span>
      </div>

      {/* Curved SVG connecting wave behind the 3 daily meal nodes */}
      <div className="relative pt-1">
        <svg
          viewBox="0 0 360 36"
          className="w-full h-9 pointer-events-none select-none"
          aria-hidden="true"
        >
          <path
            d="M 48 22 Q 114 4, 180 20 T 312 18"
            fill="none"
            stroke="#a7f3d0"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="6 6"
          />
        </svg>

        <div className="grid grid-cols-3 gap-2 -mt-7 relative z-10">
          {slots.map((slot) => {
            const isDone = slot.status.state === 'done';
            const isPending = slot.status.state === 'pending';
            const isBlocked = slot.status.state === 'blocked';

            return (
              <button
                key={slot.key}
                type="button"
                onClick={() => onSelectSlot?.(slot.key)}
                className={`rounded-2xl border p-2.5 flex flex-col items-center text-center gap-1 transition cursor-pointer active:scale-95 ${
                  isDone
                    ? 'border-emerald-300 bg-emerald-50/90 text-emerald-950'
                    : isPending
                      ? 'border-emerald-300 bg-emerald-50/90 text-slate-900 shadow-xs'
                      : isBlocked
                        ? 'border-rose-200 bg-rose-50/70 text-rose-950'
                        : 'border-slate-200 bg-slate-50/70 text-slate-500'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-white border border-emerald-100 shadow-xs flex items-center justify-center text-base">
                  <span role="img" aria-hidden="true">
                    {slot.emoji}
                  </span>
                </div>

                <div className="text-xs font-bold leading-tight">{slot.title}</div>
                <div className="text-[11px] font-medium opacity-75">{slot.sub}</div>

                <div className="pt-0.5">
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Done</span>
                    </span>
                  ) : isPending ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{slot.status.count} Due</span>
                    </span>
                  ) : isBlocked ? (
                    <span className="text-[11px] font-bold text-rose-700">Verify</span>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-400">—</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
