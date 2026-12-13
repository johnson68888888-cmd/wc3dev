// Shared HUD number and time formatters: compact counts (1.2k), percents, m:ss clocks, explicitly signed amounts.

const UNITS = ['', 'k', 'M', 'B'] as const;

/** Whole percent of a fraction: 0.25 -> 25%. */
export const pctOf = (f: number): string => `${Math.round(f * 100)}%`;

/**
 * Rounded count; from 1000 up one decimal with a unit suffix (1.2k, 3.4M), no trailing ".0". Unit chosen after
 * rounding.
 */
export function compact(v: number): string {
  let a = Math.abs(v);
  const whole = Math.round(a);
  if (whole < 1000) return whole === 0 ? '0' : `${v < 0 ? '-' : ''}${whole}`;
  let u = 0;
  let tenths = whole * 10;
  while (tenths >= 10_000 && u < UNITS.length - 1) {
    a /= 1000;
    u++;
    tenths = Math.round(a * 10);
  }
  const s = (tenths / 10).toFixed(1);
  return `${v < 0 ? '-' : ''}${s.endsWith('.0') ? s.slice(0, -2) : s}${UNITS[u]}`;
}

/** m:ss of whole seconds (fractions dropped; negative counts as 0). */
export function mmss(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Compact amount with an explicit sign: +1.2k, -35, 0. */
export function signed(v: number): string {
  const r = compact(v);
  return v > 0 && r !== '0' ? `+${r}` : r;
}
