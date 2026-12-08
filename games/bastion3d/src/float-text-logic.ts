// Floating combat text decisions without DOM: fan-out offset, life per kind, fade and the label transform.
import { FLOAT_TEXT } from './data/view.ts';

/** Label looks (style/float-text.css): an ordinary hit, a crit, a dodge. */
export type FloatKind = 'hit' | 'crit' | 'miss';

/** Sideways nudge, px, of the `n`th label: labels at one spot fan out around the middle instead of stacking. */
export function fanOffset(n: number): number {
  return ((n % FLOAT_TEXT.fan) - (FLOAT_TEXT.fan - 1) / 2) * FLOAT_TEXT.fanPx;
}

/** Seconds a label of this kind stays up. */
export function floatLife(kind: FloatKind): number {
  return kind === 'crit' ? FLOAT_TEXT.critLife : FLOAT_TEXT.life;
}

/** Height, m, of a label `age` s after the hit that started `y0` m above the ground. */
export function floatHeight(y0: number, age: number): number {
  return y0 + age * FLOAT_TEXT.rise;
}

/** The label is over: its life is spent or its anchor is behind the camera (`depth` > 1). */
export function floatDone(age: number, life: number, depth: number): boolean {
  return age >= life || depth > 1;
}

/** CSS opacity: stays strong, fades out at the end of the life. */
export function floatOpacity(age: number, life: number): string {
  return (1 - (age / life) ** 2).toFixed(2);
}

/** CSS transform placing the label's bottom centre at screen point (sx + dx, sy). */
export function floatTransform(sx: number, sy: number, dx: number): string {
  return `translate(${(sx + dx).toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
}

/** Text of a damage number: crits get a "!". */
export function floatDamageText(v: number, kind: FloatKind): string {
  return kind === 'crit' ? `${Math.round(v)}!` : `${Math.round(v)}`;
}
