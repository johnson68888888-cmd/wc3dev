// What the court's blows leave on a foe besides the wound: its splash, the empress's tide mark, broken armour.
import type { AtkType } from '../data/damage.ts';
import { TIDE } from '../data/tide.ts';
import { G } from '../sim/game-state.ts';
import { sunderSoldier } from '../units/ailments.ts';
import { rollShot } from '../units/combat-stats.ts';
import { daze, type Foe, rowOf, soldierOf, wound } from '../units/foes.ts';
import { CRACKED } from '../units/guest.ts';
import { cast, type Member, splash, TIDES } from './court.ts';

/** Its own key, as others would strike it. */
export const keyOf = (m: Member): number => m.proxy || -m.s.id;
export function stun(by: Member, q: Foe, seconds: number): void {
  if (daze(q.key, seconds)) splash('stun', by, q.x, q.y, q.z, seconds);
}
export function sunder(by: Member, q: Foe, points: number, seconds: number): void {
  if (rowOf(q.key) >= 0) CRACKED.set(q.key, { by: points, until: G.time + seconds });
  else {
    const s = soldierOf(q.key);
    if (s) sunderSoldier(s, points, seconds);
  }
  splash('sunder', by, q.x, q.y, q.z, points);
}

/** What one ordinary blow of `m` does: a hired one's counts its rank, the forge's work and every other bonus. */
export const swing = (m: Member): number => (m.proxy ? m.s.def.dmg : rollShot(m.s).dmg);

/** One wound. The empress's wounds fill the foe's tide mark unless they are the mark's own. */
export function hurt(by: Member, q: Foe, dmg: number, quiet = false): void {
  if (rowOf(q.key) < 0 && !soldierOf(q.key)) return;
  const lost = wound(q.key, dmg, by.s.def.atkType as AtkType, by.s.f, by.s);
  splash('hit', by, q.x, q.y, q.z, lost);
  if (by.id === 'QE' && !quiet) mark(by, q);
}
function mark(by: Member, q: Foe): void {
  const { full, lasts } = TIDE.crown;
  const now = TIDES.time;
  const m = TIDES.marks.get(q.key);
  const n = m && m.until > now ? m.n : 0;
  if (n < full) {
    TIDES.marks.set(q.key, { n: n + 1, until: now + lasts });
    splash('mark', by, q.x, q.y, q.z, n + 1);
    return;
  }
  TIDES.marks.delete(q.key);
  cast('backflow', by, q.x, q.z, 0, { loose: true, size: TIDE.crown.r });
}
