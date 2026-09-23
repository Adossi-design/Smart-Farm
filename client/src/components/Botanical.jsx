import { useId } from 'react';
import { cx } from '../lib/cx';

// Hand-drawn botanical shapes used as decoration. They inherit color from `currentColor`,
// so tint them with text-* classes. All are aria-hidden.

// A single leaf pointing up, with its base at (0, 0).
const LEAF = 'M0 0C-11-14-14-38 0-62C14-38 11-14 0 0Z';
const VEIN = 'M0-4C.6-22 .4-40 0-55';

// [x, y, rotation, scale] of each leaf along the sprig's stem.
const SPRIG_LEAVES = [
  [60, 206, -54, 1.05],
  [60, 190, 52, 1],
  [61, 162, -50, 0.95],
  [61, 146, 47, 0.9],
  [62, 119, -45, 0.84],
  [62, 103, 42, 0.78],
  [62, 77, -38, 0.68],
  [62, 62, 35, 0.62],
  [61, 40, -26, 0.5],
  [61, 32, 24, 0.45],
  [60, 22, 0, 0.48]
];

export function Leaf({ className, veins = true }) {
  return (
    <svg viewBox="-20 -66 40 70" className={className} aria-hidden>
      <path d={LEAF} fill="currentColor" />
      {veins && <path d={VEIN} fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />}
    </svg>
  );
}

/** A stem with alternating leaves — the main decorative motif. */
export function Sprig({ className, veins = true }) {
  return (
    <svg viewBox="0 0 120 240" className={className} aria-hidden>
      <path d="M60 238C57 190 65 120 60 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      {SPRIG_LEAVES.map(([x, y, rotate, scale]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
          <path d={LEAF} fill="currentColor" />
          {veins && (
            <path d={VEIN} fill="none" stroke="white" strokeOpacity="0.3" strokeWidth={1.6 / scale} strokeLinecap="round" />
          )}
        </g>
      ))}
    </svg>
  );
}

/** A soft, tiled pattern of small leaves for backgrounds. Fills its (positioned) parent. */
export function LeafPattern({ className, size = 72 }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={cx('pointer-events-none absolute inset-0 h-full w-full', className)} aria-hidden>
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          <g transform={`translate(${size * 0.28} ${size * 0.62}) rotate(-35) scale(${size / 190})`}>
            <path d={LEAF} fill="currentColor" />
          </g>
          <g transform={`translate(${size * 0.78} ${size * 0.22}) rotate(40) scale(${size / 240})`}>
            <path d={LEAF} fill="currentColor" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Toumaï's mark: a two-leaf sprout. */
export function BrandMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-leaf-700" />
      <path d="M16 26V15" stroke="#D6EFDB" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 16c0-5 3.4-8.4 8.5-8.5 0 5.1-3.4 8.5-8.5 8.5Z" fill="#7CC48D" />
      <path d="M16 19.5c0-4-2.8-6.8-6.8-6.8 0 4 2.8 6.8 6.8 6.8Z" fill="#AEDDB8" />
    </svg>
  );
}

/** Two crossed sprigs, used on empty states and illustrations. */
export function SprigPair({ className }) {
  return (
    <div className={cx('relative', className)} aria-hidden>
      <Sprig className="absolute bottom-0 left-1/2 h-full -translate-x-[85%] -rotate-[18deg] text-leaf-300" />
      <Sprig className="absolute bottom-0 left-1/2 h-[82%] -translate-x-[15%] rotate-[20deg] text-leaf-400" />
    </div>
  );
}
