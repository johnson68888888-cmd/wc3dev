// Floating combat text decisions without DOM: per-target merging, spread slots, life, fade and the label transform.
import { FLOAT_TEXT } from '../data/float-text.ts';
import { ZT } from '../data/zombies.ts';

/** Label looks (style/float-text.css): an ordinary hit, a crit, a dodge, a forge upgrade over the hero. */
export type FloatKind = 'hit' | 'crit' | 'miss' | 'up';

/** Sideways nudge, px, of spread slot `n`: 0, +1, -1, +2, -2 … × fanPx, `fan` slots per row. */
export function fanOffset(n: number): number {
  const k = n % FLOAT_TEXT.fan;
  return ((k % 2 === 1 ? k + 1 : 0 - k) / 2) * FLOAT_TEXT.fanPx;
}

/** Upward nudge, px, of spread slot `n`: each full row of `fan` slots stacks one rowPx higher. */
export function fanRise(n: number): number {
  return Math.floor(n / FLOAT_TEXT.fan) * FLOAT_TEXT.rowPx;
}

/** What merging and spreading read of a pooled label. */
export interface FloatSlot {
  live: boolean;
  /** struck target (hitTarget), -1: never merges */
  key: number;
  kind: FloatKind;
  age: number;
  /** anchor on the ground, m */
  x: number;
  z: number;
  /** spread slot (fanOffset / fanRise) */
  slot: number;
}

/** Index of the live label a new `kind` hit on target `key` adds to (same target and kind, younger than
 *  FLOAT_TEXT.merge s), -1 for none. */
export function floatMergeInto(pool: readonly FloatSlot[], key: number, kind: FloatKind): number {
  if (key < 0) return -1;
  for (let i = 0; i < pool.length; i++) {
    const l = pool[i];
    if (l.live && l.key === key && l.kind === kind && l.age < FLOAT_TEXT.merge) return i;
  }
  return -1;
}

/** Lowest spread slot no live label within FLOAT_TEXT.near m of (x, z) holds, so numbers on a crowd sit side by
 *  side instead of on top of each other. */
export function floatFreeSlot(pool: readonly FloatSlot[], x: number, z: number): number {
  const rr = FLOAT_TEXT.near * FLOAT_TEXT.near;
  let used = 0;
  for (const l of pool) {
    if (!l.live || l.slot >= SLOTS || (l.x - x) ** 2 + (l.z - z) ** 2 > rr) continue;
    used |= 1 << l.slot;
  }
  for (let n = 0; n < SLOTS; n++) if ((used & (1 << n)) === 0) return n;
  return SLOTS;
}

/** Spread slots tracked per spot (bits of an int); a crowd beyond takes the last. */
const SLOTS = 30;

/** Seconds a label of this kind stays up. */
export function floatLife(kind: FloatKind): number {
  if (kind === 'up') return FLOAT_TEXT.upLife;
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
  slot: number,
  age: number,
  life: number,
): void {
  const x = floatSnap(sx + fanOffset(slot));
  const y = floatSnap(sy - fanRise(slot));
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
