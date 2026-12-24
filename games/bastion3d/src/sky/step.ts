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
import { hiredBlow, hiredEnd, hiredStep, hiredTake } from './hired.ts';
import { buried, garrison, guardBear, guardRaze, guardStep, guardStrike, machineIn } from './host.ts';
import { settleLifts } from './lifted.ts';
import { plantsStep, wardTake } from './plants.ts';
import { FIGHTERS, TOWERS } from './roster.ts';
import { isStill } from './striker.ts';
import { forget, WAR } from './war.ts';

export function warStep(dt: number): void {
  const was = WAR.time;
  WAR.time += dt;
  plantsStep(dt, was);
  for (let k = 0; k < TOWERS.length; k++) TOWERS[k].step(dt);
  for (let k = 0; k < FIGHTERS.length; k++) {
    const f = FIGHTERS[k];
    if (f.key > 0) guardStep(f, dt, G.time);
    else if (f.key < 0) hiredEnd(f, dt);
    else f.step(dt);
  }
  for (let k = FIGHTERS.length - 1; k >= 0; k--) if (buried(FIGHTERS[k])) FIGHTERS.splice(k, 1);
  flyAll(dt);
  runLate();
  settleLifts();
  forget();
}
const LOWEST = Math.min(...Object.values(SKY_RANK));
const SHAPES = Object.fromEntries(Object.entries(UNIT).map(([id, { body, high }]) => [id, { body, high }])) as Readonly<
  Record<UnitId, Shape>
>;
addHouse({
  step: hiredStep,
  cast: hiredBlow,
  blow: hiredBlow,
  take: hiredTake,
  after: warStep,
  ward: wardTake,
  enrol: garrison,
  strike: guardStrike,
  raze: guardRaze,
  bear: (i, dmg) => (Z.rank[i] < LOWEST ? dmg : guardBear(i, dmg)),
  fell(i) {
    // the lock of the five calamities counts as broken only by the player's side
    if (Z.rank[i] === SKY_RANK.J3 && (BLAME.f < 0 || isAlly(HUMAN, BLAME.f))) G.unsealed.slain = true;
    return false;
  },
  holds(i) {
    const m = Z.rank[i] < LOWEST ? undefined : machineIn(i);
    return !!m && !isStill(m.clip);
  },
  shape: (i) => (Z.rank[i] < LOWEST ? undefined : SHAPES[guardOf(Z.rank[i]) as UnitId]),
});
