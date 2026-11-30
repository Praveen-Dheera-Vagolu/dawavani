/**
 * Color- and shape-matched tablet/capsule SVG illustration so elderly
 * and village patients immediately recognize each medicine visually.
 */
export default function PillGraphic({ appearance = '', size = 'md' }) {
  const lower = String(appearance || '').toLowerCase();
  const isCapsule = lower.includes('capsule');

  let fillA = '#f8fafc';
  let fillB = '#e2e8f0';
  let stroke = '#64748b';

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
    fillB = '#a7f3d0';
    stroke = '#0284c7';
  }

  const boxSize =
    size === 'lg' ? 'w-16 h-16 rounded-2xl' : 'w-12 h-12 rounded-2xl';
  const capsuleSvg = size === 'lg' ? 'w-11 h-7' : 'w-8 h-5';
  const tabletSvg = size === 'lg' ? 'w-10 h-10' : 'w-7 h-7';

  return (
    <div
      className={`${boxSize} bg-white border border-emerald-200 flex items-center justify-center shrink-0 shadow-xs`}
      title={appearance || 'Medicine pill'}
    >
      {isCapsule ? (
        <svg viewBox="0 0 40 24" className={`${capsuleSvg} animate-float-gentle`} aria-hidden="true">
          <rect x="2" y="4" width="36" height="16" rx="8" fill={fillB} stroke={stroke} strokeWidth="2" />
          <path d="M10 4 H20 V20 H10 A8 8 0 0 1 10 4 Z" fill={fillA} stroke={stroke} strokeWidth="2" />
        </svg>
      ) : (
        <svg viewBox="0 0 32 32" className={`${tabletSvg} animate-float-gentle`} aria-hidden="true">
          <circle cx="16" cy="16" r="11" fill={fillA} stroke={stroke} strokeWidth="2" />
          <line x1="8" y1="16" x2="24" y2="16" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}
