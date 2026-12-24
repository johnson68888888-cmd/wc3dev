// The war of the five calamities, step by step: who broke the seal, what is bred, who is out, who fell and what that
// changes for the others.
import type { Calamity } from '../calamity/calamity.ts';
import { through, worldX, worldZ } from '../calamity/lens.ts';
import { HUNTERS } from '../calamity/roll.ts';
import { kindred } from '../calamity/war-mind.ts';
import { KINDS } from '../data/calamity-nests.ts';
import { BOND, GREAT } from '../data/calamity-war.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { calamityDied, cradleRazed } from '../meta/rewards.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { emperorFell } from '../sky/legacy.ts';
import { breedStep } from './breed.ts';
import { musterGuards, relieve } from './escort.ts';
import { warHostStep } from './host.ts';
import { rewindStep } from './rewind.ts';
import { breakSeal, calamitiesFree, forgetSunk, lastChapter, lose, sink, siteOf } from './seal.ts';
import './shell.ts';
import type { Cradle } from './state.ts';

/** Steps between two orders to them. */
const ORDERS = 5;
/** Those that are left rage: they hurry, and what they wait for most comes in half the time. */
function enrage(): void {
  for (const m of kindred()) {
    if (!m.duty) continue;
    m.duty.wrath = G.time + BOND.wrath;
    for (const move of GREAT) {
      const at = m.ready.get(move);
      if (at !== undefined && at > G.time) m.ready.set(move, G.time + (at - G.time) / 2);
    }
  }
}
function fallen(c: Cradle, m: Calamity | undefined): void {
  c.who = 0;
  c.dead++;
  c.flees = false;
  c.lane = -1;
  c.goes = 0;
  c.until = G.time + INDUSTRY.cooldown;
  const [x, z] = m ? through(m.hand.lens, () => [worldX(m.x), worldZ(m.z)]) : [c.x, c.z];
  EV.emit(E.calamityFell, x, 0, z, KINDS.indexOf(c.kind), calamityDied(x, z));
  relieve(c);
  enrage();
  if (lastChapter() || G.unsealed.closed) sink(c);
}
function watch(c: Cradle): void {
  if (c.site >= 0 && !siteOf(c)) lose(c, c.due ? cradleRazed() : 0);
  if (!c.who || c.due) return;
  if (c.born === G.time) musterGuards(c);
  const m = HUNTERS.find((o) => o.who === c.who);
  if (!m || m.down) fallen(c, m);
}
export function unsealedStep(dt: number): void {
  const u = G.unsealed;
  if (!u.freed && u.slain && emperorFell()) breakSeal('emperor');
  rewindStep();
  if (!calamitiesFree()) return;
  breedStep(dt);
  for (const c of u.cradles) watch(c);
  if (G.step % ORDERS === 0) warHostStep();
  forgetSunk();
}
