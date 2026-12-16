// One hive hero. Re-read the packed row and its live attack clock, so a save or a broken cast needs no extra timer.
import { FATHER, KNELL, TIME_BREAK } from '../data/father.ts';
import { ZRANK } from '../data/zombies.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { ANIM } from './anim-mode.ts';
import { canHit, FLOW_F } from './faction.ts';

const r2 = KNELL.skill.radius ** 2;

export function stasis(): Soldier | null {
  if (!Z.n) return null;
  const i = Z.rank.indexOf(ZRANK.father);
  if (i < 0 || i >= Z.n || Z.state[i] !== ZSTATE.active || Z.mode[i] !== ANIM.attack || Z.stun[i] > 0) return null;
  const left = KNELL.hit - Z.mt[i];
  if (left > TIME_BREAK.lock + 1e-5 || left <= 1e-5) return null;
  const s = SOL[Z.tgt[i]];
  if (!s?.alive || !canHit(Z.f[i], s.f)) return null;
  const d2 = (Z.x[i] - s.x) ** 2 + (Z.z[i] - s.z) ** 2;
  return d2 < FATHER.range ** 2 && losFree(Z.x[i], Z.z[i], s.x, s.z) ? s : null;
}

export function inStasis(field: Soldier | null, s: Soldier | undefined): boolean {
  return !!field && !!s?.alive && canHit(FLOW_F, s.f) && inKnell(field, s.x, s.z);
}

export function inKnell(field: Soldier | null, x: number, z: number): boolean {
  return !!field && (x - field.x) ** 2 + (z - field.z) ** 2 <= r2 + 1e-8;
}

/** First entry along a step, including a shot fast enough to cross the entire field. One means no interception. */
export function entry(field: Soldier, x: number, z: number, dx: number, dz: number): number {
  const ox = x - field.x;
  const oz = z - field.z;
  const b = ox * dx + oz * dz;
  if (b >= 0) return 1;
  const a = dx * dx + dz * dz;
  const det = b * b - a * (ox * ox + oz * oz - r2);
  return det > 0 ? Math.max(0, Math.min(1, (-b - Math.sqrt(det)) / a)) : 1;
}
