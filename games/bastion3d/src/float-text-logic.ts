// Floating combat text decisions without DOM: fan-out offset, life per kind, fade and the label transform.
import { FLOAT_TEXT } from './data/float-text.ts';
import { ZT } from './data/zombies.ts';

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

/** Opacity quantised to 1/`opacitySteps`: stays strong, fades out at the end of the life. */
export function floatOpacity(age: number, life: number): number {
  return Math.round((1 - (age / life) ** 2) * FLOAT_TEXT.opacitySteps) / FLOAT_TEXT.opacitySteps;
}

/** Screen coordinate snapped to the `posStepPx` grid (error <= half a step). */
export function floatSnap(v: number): number {
  return Math.round(v / FLOAT_TEXT.posStepPx) * FLOAT_TEXT.posStepPx;
}

/** CSS transform placing the label's bottom centre at screen point (x, y). */
export function floatTransform(x: number, y: number): string {
  return `translate(${x}px, ${y}px) translate(-50%, -100%)`;
}

/** What a label last wrote to its element; NaN = nothing yet. */
export interface FloatShown {
  x: number;
  y: number;
  op: number;
}

/** The element style slots a label writes. */
export interface FloatStyle {
  transform: string;
  opacity: string;
}

/** Writes the label's position and opacity to `style`, only the part whose snapped value changed. */
export function floatShow(
  s: FloatShown,
  style: FloatStyle,
  sx: number,
  sy: number,
  dx: number,
  age: number,
  life: number,
): void {
  const x = floatSnap(sx + dx);
  const y = floatSnap(sy);
  if (x !== s.x || y !== s.y) {
    s.x = x;
    s.y = y;
    style.transform = floatTransform(x, y);
  }
  const op = floatOpacity(age, life);
  if (op !== s.op) {
    s.op = op;
    style.opacity = `${op}`;
  }
}

/** CSS colour of a hit's number: the struck zombie type's. */
export function floatColor(type: number): string {
  return FLOAT_TEXT.color[type];
}

/** Size factor of a damage number: grows with the damage as a share of the struck type's hp, quantised. */
export function floatScale(v: number, type: number): number {
  const t = Math.min(1, Math.max(0, v / ZT[type].hp / FLOAT_TEXT.scale.fullFrac));
  const s = FLOAT_TEXT.scale.min + (FLOAT_TEXT.scale.max - FLOAT_TEXT.scale.min) * t;
  return Math.round(s / FLOAT_TEXT.scale.step) * FLOAT_TEXT.scale.step;
}

/** Text of a damage number: crits get a "!". */
export function floatDamageText(v: number, kind: FloatKind): string {
  return kind === 'crit' ? `${Math.round(v)}!` : `${Math.round(v)}`;
}
