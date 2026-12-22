// Hero cast presentation: which cast pose plays and for how long, its effects held until the shot leaves, rune glow.

import { HERO_VIEW } from '../data/view-units.ts';
import { HERO_ANIM } from '../sim/anim-mode.ts';

type CastKey = keyof typeof HERO_ANIM;
const isCastKey = (k: string): k is CastKey => k in HERO_ANIM;

/** The playing cast (key '' = none), its time s, whether its effects played, and the glow level. */
const C = { key: '' as CastKey | '', t: 0, rate: 1, fired: true, glow: HERO_VIEW.glow.idle as number };
let fire: () => void = () => {};

/** Starts the cast pose of skill `key`; `fx` plays when the shot leaves (at once for skills without a pose). */
export function heroCastStart(key: string, fx: () => void): void {
  if (!isCastKey(key)) {
    fx();
    return;
  }
  if (!C.fired) fire();
  C.key = key;
  C.t = 0;
  C.rate = 1;
  C.fired = false;
  fire = fx;
}

/** Per frame: advances the pose; fires held effects at the release; eases the glow. */
export function heroCastStep(dt: number): void {
  const G = HERO_VIEW.glow;
  C.glow = Math.max(G.idle, C.glow - dt * G.fade);
  if (!C.key) return;
  const d = HERO_VIEW.cast[C.key];
  C.t += dt * C.rate;
  if (!C.fired) {
    C.glow = Math.max(C.glow, G.idle + (G.peak - G.idle) * Math.min(1, C.t / d.release));
    if (C.t >= d.release) {
      C.fired = true;
      fire();
    }
  }
  if (C.t >= d.dur) C.key = '';
}

/** Crowd mode and mode time of the playing cast pose, or -1 when none plays. */
export function heroCastMode(): number {
  return C.key ? HERO_ANIM[C.key] : -1;
}
export function heroCastTime(): number {
  const { release } = HERO_VIEW.cast.awaken;
  // drawn up slowly while the light runs into the weapon, then down in a tenth of a second
  if (C.key !== 'awaken' || C.t >= release) return C.t;
  return C.t * 0.6 + 0.4 * release * Math.max(0, 1 - (release - C.t) / 0.1);
}
export const heroGlow = (): number => C.glow;

/** New game: no pose, nothing held. */
export function heroCastReset(): void {
  C.key = '';
  C.fired = true;
  C.glow = HERO_VIEW.glow.idle;
  C.rate = 1;
}

/** Dev (gallery): holds the pose of `key` at time t s (rate 0), or plays it from t at normal speed. */
export function heroCastHold(key: string, t: number, hold: boolean): void {
  heroCastStart(key, () => {});
  C.t = t;
  C.rate = hold ? 0 : 1;
}
