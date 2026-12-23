// The awakened widow's waltz: whom time holds, where the dance carries her, and what opens when it runs again.

import { CUTS, danceAt, type Floor, WALTZ } from '../data/calamity-waltz.ts';
import { WIDOW } from '../data/calamity-widow.ts';
import { omen } from './arena.ts';
import { floorY } from './lens.ts';
import { alivePrey, holdPrey, mangle, type Prey, preyNear, tossPrey, whereIs } from './prey.ts';
import type { PaleWidow } from './widow.ts';
import { bloodlet, callIn, spotsOf } from './widow-kit.ts';

export const floorOf = (m: PaleWidow): Floor => ({ x: m.aim.x, z: m.aim.z, fx: m.left.x, fz: m.left.z });
export const waltzing = (m: PaleWidow): boolean => m.awake && m.clip === 'Banquet';
/** Blow 0 shows the floor, blow 1 is time running on. */
export function landWaltz(m: PaleWidow, k: number): void {
  const { x, z, fx, fz } = floorOf(m);
  if (!k) {
    m.own(omen('waltz', x, floorY(x, z), z, m.yaw, WALTZ.r, [fx, fz]));
    return;
  }
  const list = m.drinks.filter(alivePrey);
  m.drinks = [];
  omen('encore', x, floorY(x, z), z, Math.atan2(x - fx, z - fz), WALTZ.r, [fx, fz, ...spotsOf(list)]);
  callIn(m, list);
  for (const p of list) {
    if (!alivePrey(p)) continue;
    tossPrey(p, 1.4);
    bloodlet({ ...p, ...whereIs(p) }, WALTZ.share);
  }
}
/** One cut through everyone she holds. */
function cutAll(list: readonly Prey[]): void {
  for (const p of list) {
    if (!alivePrey(p)) continue;
    const left = p.s?.hp ?? p.b?.hp ?? 0;
    mangle({ ...p, ...whereIs(p) }, Math.min(WIDOW.dmg * WALTZ.cut, left * WALTZ.spares));
  }
}
/** Time stands from `stops` to `runs`: who is held, and her cuts. */
function whileStill(m: PaleWidow, was: number): void {
  if (was < WALTZ.stops) {
    m.drinks = preyNear(m.aim.x, m.aim.z, WALTZ.r);
    for (const p of m.drinks) holdPrey(p, 0.35);
  }
  // held from step to step: if she falls, so does this
  for (const p of m.drinks) if (p.kind !== 'hero') holdPrey(p, 0.12);
  for (const c of CUTS) if (was < c && m.t >= c) cutAll(m.drinks);
}
export function duringWaltz(m: PaleWidow, was: number, dt: number): void {
  const { t } = m;
  if (t < WALTZ.dances) m.face(m.aim.x, m.aim.z, dt);
  if (t >= WALTZ.stops && t < WALTZ.runs) whileStill(m, was);
  if (t < WALTZ.dances || was >= WALTZ.ends) return;
  Object.assign(m, danceAt(floorOf(m), t));
}
