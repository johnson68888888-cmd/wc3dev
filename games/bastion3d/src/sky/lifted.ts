// The crowd the emperor has taken off the ground: who hangs, how high, and when they come down.
import { INVERT } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { ALOFT } from '../zombies/aloft.ts';
import { WAR } from './war.ts';

const LASTS = INVERT.down - INVERT.lift;
const clip = (u: number) => Math.min(1, Math.max(0, u));
/** Height of body or stone `k`, `t` seconds after gravity turned over: up slowly, straining, and down at once. */
export function hung(k: number, t: number): number {
  if (t <= 0 || t > LASTS + 0.1) return 0;
  const u = clip((t - 0.25 * dice(k, 1)) / 1.35);
  const top = 3.4 + 4.2 * dice(k, 2);
  const high = top * u * u * (3 - 2 * u) + 0.3 * u * Math.sin(t * 2.6 + k);
  // drawn up a hand's breadth more just before the fall
  const last = 0.9 * clip((t - LASTS + 0.35) / 0.25);
  return (high + last) * (1 - clip((t - LASTS) / 0.09) ** 2);
}
/** How far the hanging field has turned (radians) after `t` seconds: slowly, then faster. */
export const fieldTurn = (t: number): number => INVERT.turns * clip(t / LASTS) ** 1.8;
/** Lifts these zombies from now on. */
export function raise(ids: readonly number[]): void {
  const all = new Set(ids);
  const from = WAR.time;
  ALOFT.of = (id) => (all.has(id) ? hung(id, WAR.time - from) : 0);
}
