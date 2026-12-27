// Status effects in play (data/status.ts): zombie ones in packed Z columns (`<key>`: s left, `<key>Full`: the time
// it was last set to), the hero's in G.hero.st / stFull. Adding and running down follow the table's stack, tick and
// hold. No three / DOM; nothing allocated per step.

import { chillScale } from '../ai/horde-economy.ts';
import { SKILL } from '../data/skills.ts';
import { HERO_STATUS, type HeroStatusKey, STATUS, Z_STATUS, type ZStatusKey } from '../data/status.ts';
import { G } from '../sim/game-state.ts';
import { Z } from './zombies.ts';

// Z columns keep their arrays for the store's life (load copies into them), so they can be listed once
const Z_LEFT = Z_STATUS.map((k) => Z[k]);
const Z_FULL = Z_STATUS.map((k) => Z[`${k}Full` as const]);
const Z_HOLD = Z_STATUS.map((k) => {
  const h = (STATUS[k] as { hold?: ZStatusKey }).hold;
  return h ? Z_STATUS.indexOf(h) : -1;
});
const Z_COL = Object.fromEntries(Z_STATUS.map((k, s) => [k, s])) as Record<ZStatusKey, number>;

/** The time a status that has `left` s gets from a new application of `dur` s. */
const stacked = (rule: 'max' | 'set', left: number, dur: number): number => (rule === 'max' && left > dur ? left : dur);

/** Puts status key on zombie row i for dur s (stacking by the table). */
export function zStatusAdd(i: number, key: ZStatusKey, duration: number, speed = Number(SKILL.flare.slow)): void {
  const dur = key === 'slow' ? duration * chillScale(Z.f[i]) : duration;
  if (key === 'slow' && Z.slowK[i] === 0.85 && speed < 0.85) Z.slow[i] = 0;
  if (key === 'slow' && dur >= Z.slow[i]) Z.slowK[i] = speed;
  const s = Z_COL[key];
  const L = Z_LEFT[s];
  const t = stacked(STATUS[key].stack, L[i], dur);
  if (t === L[i]) return;
  L[i] = t;
  Z_FULL[s][i] = t;
}

export function slowSpeed(i: number): number {
  return Z.slowK[i] || SKILL.flare.slow;
}

// Specialize the default table without skipping a new timer or a change to the hold rules.
const basicTimers =
  Z_STATUS.length === 3 && Z_HOLD[Z_COL.slow] === Z_COL.stun && Z_HOLD[Z_COL.stun] === -1 && Z_HOLD[Z_COL.burn] === -1;

/** Runs down zombie row i's statuses by dt (an awake zombie's step). A held one waits while its holder runs;
 *  the holder is an earlier row, so walking back reads its value from before this step. */
export function zStatusStep(i: number, dt: number): void {
  if (basicTimers) {
    if (Z.stun[i] > 0) Z.stun[i] -= dt;
    else if (Z.slow[i] > 0) Z.slow[i] -= dt;
    if (Z.burn[i] > 0) Z.burn[i] -= dt;
    return;
  }
  for (let s = Z_LEFT.length - 1; s >= 0; s--) {
    const L = Z_LEFT[s];
    if (L[i] <= 0) continue;
    const h = Z_HOLD[s];
    if (h < 0 || Z_LEFT[h][i] <= 0) L[i] -= dt;
  }
}

/** Seconds left of status key on zombie row i, and the share of its full time (1 when just set). */
export const zStatusLeft = (i: number, key: ZStatusKey): number => Z_LEFT[Z_COL[key]][i];
export function zStatusShare(i: number, key: ZStatusKey): number {
  const s = Z_COL[key];
  return Z_FULL[s][i] > 0 ? Z_LEFT[s][i] / Z_FULL[s][i] : 0;
}

/** Puts status key on the hero for dur s. */
export function heroStatusAdd(key: HeroStatusKey, dur: number): void {
  const h = G.hero;
  const t = stacked(STATUS[key].stack, h.st[key], dur);
  h.st[key] = t;
  h.stFull[key] = t;
}

/** Runs down the hero's statuses that tick at `tick` by dt, never below 0. */
export function heroStatusStep(tick: 'early' | 'late', dt: number): void {
  const st = G.hero.st;
  for (let k = 0; k < HERO_STATUS.length; k++) {
    const key = HERO_STATUS[k] as HeroStatusKey;
    if (STATUS[key].tick === tick && st[key] > 0) st[key] = Math.max(0, st[key] - dt);
  }
}
