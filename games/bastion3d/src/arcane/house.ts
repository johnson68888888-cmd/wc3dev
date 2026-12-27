// The arcane court as a house of the match: who of it lives in which body (units/lodge.ts), what a wall of light holds
// back from friends behind it.
import { isLord, KIN, mageClip } from '../data/arcane.ts';
import { ARCANE_RANK, type ArcaneGuard, isArcaneGuard, mageOfGuard } from '../data/arcane-wild.ts';
import { guardOf } from '../data/hall-posts.ts';
import { G } from '../sim/game-state.ts';
import { addHouse } from '../units/guest.ts';
import { type House, Wild } from '../units/lodge.ts';
import { Hired } from '../units/lodge-hired.ts';
import type { Soldier } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { Lord } from './lord.ts';
import { Mage } from './mage.ts';
import { voidOf } from './realm.ts';
import { MAGES } from './roster.ts';
import { musterSpires } from './spire-roll.ts';
import { stepCourt } from './step.ts';
import { behindWard } from './wards.ts';
import { sheltered } from './weaver.ts';

/** Seconds the fallen stay before they sink, and are forgotten. */
const REMAINS = 4;

const COURT: House<Mage> = {
  tenants: MAGES,
  ranks: ARCANE_RANK,
  make(guard, x, z, yaw, f) {
    if (!isArcaneGuard(guard)) return;
    const id = mageOfGuard(guard);
    return isLord(id) ? new Lord(id, x, z, yaw, f) : new Mage(id, x, z, yaw, f);
  },
  // the master has one life for all three of her forms
  carries: (m) => [m.hp, m.whole],
  fallen: (m) => voidOf(m.who),
};
const WILD = new Wild(COURT);
const HIRED = new Hired(COURT);
/** Who of the court has row `i` of the horde's table for a body, and who fights in soldier `s`. */
export const mageIn = (i: number): Mage | undefined => WILD.in(i);
export const mageOf = (s: Soldier): Mage | undefined => HIRED.of(s);

const buried = (m: Mage): boolean => !!m.key && m.down && m.t > mageClip(m.id, 'Death').seconds + REMAINS;
function live(m: Mage, dt: number): void {
  if (m.key > 0) WILD.step(m, dt, G.time);
  else if (m.key < 0) HIRED.end(m, dt);
  else m.step(dt);
}
addHouse({
  step: (s, dt) => HIRED.step(s, dt),
  cast: (s, zi) => HIRED.blow(s, zi),
  blow: (s, zi) => HIRED.blow(s, zi),
  take: (s, dmg, share) => HIRED.take(s, dmg, share),
  firm: (s) => !!HIRED.of(s)?.sealed,
  after(dt) {
    musterSpires();
    stepCourt(dt, live);
    for (let k = MAGES.length - 1; k >= 0; k--) if (buried(MAGES[k])) MAGES.splice(k, 1);
  },
  ward: (f, x, z, dmg, id) => behindWard(f, x, z, sheltered(id, dmg)),
  enrol: (i) => WILD.enrol(i),
  strike: (i, s) => WILD.strike(i, s),
  raze: (i, b) => WILD.raze(i, b),
  bear: (i, dmg) => WILD.bear(i, dmg),
  holdsRanked: (i) => WILD.holds(i),
  rooted: (i) => !!WILD.in(i)?.sealed,
  shape(i) {
    if (!WILD.owns(i)) return;
    return KIN[mageOfGuard(guardOf(Z.rank[i]) as ArcaneGuard)];
  },
});
