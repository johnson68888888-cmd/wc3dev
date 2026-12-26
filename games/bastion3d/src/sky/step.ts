// The forge's step: one clock for the towers, the fighters, everything in flight and every blow that is still to come;
// and the forge as a house of the match, which answers for the bodies its machines live in (host.ts).
import { guardOf } from '../data/hall-posts.ts';
import { UNIT, type UnitId } from '../data/sky-units.ts';
import { SKY_RANK } from '../data/sky-wild.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { addHouse, type Shape } from '../units/guest.ts';
import { BLAME } from '../zombies/zombie-damage.ts';
import { Z } from '../zombies/zombies.ts';
import { runLate } from './deeds.ts';
import { flyAll } from './flight.ts';
import { buried, HIRED, WILD } from './host.ts';
import { settleLifts } from './lifted.ts';
import { plantsStep, wardTake } from './plants.ts';
import { FIGHTERS, TOWERS } from './roster.ts';
import { forget, WAR } from './war.ts';

export function warStep(dt: number): void {
  const was = WAR.time;
  WAR.time += dt;
  plantsStep(dt, was);
  for (let k = 0; k < TOWERS.length; k++) TOWERS[k].step(dt);
  for (let k = 0; k < FIGHTERS.length; k++) {
    const f = FIGHTERS[k];
    if (f.key > 0) WILD.step(f, dt, G.time);
    else if (f.key < 0) HIRED.end(f, dt);
    else f.step(dt);
  }
  for (let k = FIGHTERS.length - 1; k >= 0; k--) if (buried(FIGHTERS[k])) FIGHTERS.splice(k, 1);
  flyAll(dt);
  runLate();
  settleLifts();
  forget();
}
const SHAPES = Object.fromEntries(Object.entries(UNIT).map(([id, { body, high }]) => [id, { body, high }])) as Readonly<
  Record<UnitId, Shape>
>;
addHouse({
  step: (s, dt) => HIRED.step(s, dt),
  cast: (s, zi) => HIRED.blow(s, zi),
  blow: (s, zi) => HIRED.blow(s, zi),
  take: (s, dmg, share) => HIRED.take(s, dmg, share),
  after: warStep,
  ward: wardTake,
  enrol: (i) => WILD.enrol(i),
  strike: (i, s) => WILD.strike(i, s),
  raze: (i, b) => WILD.raze(i, b),
  bear: (i, dmg) => WILD.bear(i, dmg),
  holdsRanked: (i) => WILD.holds(i),
  fell(i) {
    // the lock of the five calamities counts as broken only by the player's side
    if (Z.rank[i] === SKY_RANK.J3 && (BLAME.f < 0 || isAlly(HUMAN, BLAME.f))) G.unsealed.slain = true;
    return false;
  },
  shape: (i) => (WILD.owns(i) ? SHAPES[guardOf(Z.rank[i]) as UnitId] : undefined),
});
