// The calamities' step: one clock for what falls due, the nests, and everybody who fights; and the calamities as a
// house of the match, which answers for the rows their bodies have in the horde's table (host.ts).
import { GUARD_STATS, guardOf } from '../data/hall-posts.ts';
import { G } from '../sim/game-state.ts';
import { addHouse, type Shape } from '../units/guest.ts';
import { BLAME } from '../zombies/zombie-damage.ts';
import { Z } from '../zombies/zombies.ts';
import { ARENA, forgetOmens, runDue, setClock } from './arena.ts';
import type { Calamity } from './calamity.ts';
import { as } from './hand.ts';
import { bear, fell, isOurs, LOWEST, partCrowd } from './host.ts';
import { PACTS, TOLLS } from './marks.ts';
import { fit, forgetDead, settleDown } from './muster.ts';
import { inNest, LAIRS, stepNest } from './nest.ts';
import { landTossed } from './prey.ts';
import { actorIn, HUNTERS } from './roll.ts';

function act(m: Calamity, dt: number): void {
  const { duty } = m;
  if (duty) fit(m, duty);
  as(m.hand, () => {
    bear(m);
    m.step(dt);
    if (duty) settleDown(m, duty, dt);
    partCrowd(m);
  });
}
function fightStep(dt: number): void {
  setClock(G.time);
  if (!HUNTERS.length && !LAIRS.length && !ARENA.omens.length && !ARENA.due.length) return;
  runDue();
  for (const nest of LAIRS) inNest(nest, stepNest);
  for (const m of [...HUNTERS]) {
    if (m.den) inNest(m.den, () => act(m, dt));
    else act(m, dt);
  }
  forgetDead();
  landTossed();
  TOLLS.forget();
  PACTS.forget();
  forgetOmens();
}
const SHAPES: readonly (Shape | undefined)[] = Array.from({ length: 64 }, (_, rank) => {
  const id = guardOf(rank);
  return rank >= LOWEST && id ? { body: GUARD_STATS[id].body, high: GUARD_STATS[id].sc / 2 } : undefined;
});
/** What of a blow on row `i` reaches the life behind it. */
function wound(i: number, dmg: number): number {
  const left = Z.rank[i] < LOWEST ? dmg : (actorIn(Z.id[i])?.hide?.(dmg) ?? dmg);
  if (left < dmg) BLAME.share = left / dmg;
  return left;
}
addHouse({
  after: fightStep,
  holdsRanked: isOurs,
  rooted: isOurs,
  fell,
  bear: wound,
  shape: (i) => SHAPES[Z.rank[i]],
});
