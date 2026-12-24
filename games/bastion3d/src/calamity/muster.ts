// A calamity of a match from its first stir in the nest to its grave: bred at the scale of its nest, let out, grown to
// its own, kept fit for the map each step, and forgotten once it has lain dead a while.
import { NATURES } from '../data/calamity-natures.ts';
import { BOND, HARD, WAY } from '../data/calamity-war.ts';
import { slowSpeed } from '../zombies/status.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { ARENA } from './arena.ts';
import { matchLens } from './bring.ts';
import type { Calamity } from './calamity.ts';
import { type Duty, newDuty } from './duty.ts';
import { as } from './hand.ts';
import { ownX, ownZ, through, worldX, worldZ } from './lens.ts';
import { inNest, type Nest } from './nest.ts';
import { HUNTERS } from './roll.ts';
import { ROSTER } from './roster.ts';
import { bondMight } from './war-mind.ts';
import { footing, unstick } from './war-path.ts';

/** Seconds it takes to grow to its own size before its nest, and lies dead before it is forgotten. */
const GROWTH = 1.6;
const LIES = 7;

/** Stirs in `nest`, which is about to open: nobody sees or strikes it yet. */
export function conceive(nest: Nest, f: number, vigor: number, might: number): Calamity {
  return inNest(nest, () => {
    const m = as({ who: 0, f, might, lens: nest.lens }, () => new ROSTER[nest.id](nest.x, nest.z, nest.yaw));
    m.duty = newDuty(vigor, might, worldX(nest.x), worldZ(nest.z), ARENA.time);
    m.hp = m.full;
    m.drill = 'birth';
    m.den = nest;
    m.rest = 0;
    HUNTERS.push(m);
    return m;
  });
}
const smooth = (u: number): number => u * u * (3 - 2 * u);
/** Everything it keeps in its own metres, seen through another lens. */
function look(m: Calamity, k: number, x: number, z: number): void {
  const old = m.hand.lens;
  const points: { x: number; z: number }[] = [m, m.home, m.aim];
  const world = through(old, () => points.map((p) => [worldX(p.x), worldZ(p.z)]));
  const [px, pz] = through(old, () => [worldX(m.px), worldZ(m.pz)]);
  m.hand.lens = k === NATURES[m.form].scale ? matchLens(k) : { k, x, z };
  through(m.hand.lens, () => {
    for (const [i, p] of points.entries()) [p.x, p.z] = [ownX(world[i][0]), ownZ(world[i][1])];
    [m.px, m.pz] = [ownX(px), ownZ(pz)];
  });
  for (const a of m.train) a.hand.lens = m.hand.lens;
}
/** Out of its nest it swells until it has the size it fights at. */
function swell(m: Calamity, d: Duty): void {
  const to = NATURES[m.form].scale;
  const { lens } = m.hand;
  if (m.den || (lens.k === to && !lens.x && !lens.z)) return;
  d.swells ??= { from: m.hand.lens.k, to, at: ARENA.time };
  const u = Math.min(1, (ARENA.time - d.swells.at) / GROWTH);
  const [x, z] = through(m.hand.lens, () => [worldX(m.x), worldZ(m.z)]);
  look(m, u < 1 ? d.swells.from + (to - d.swells.from) * smooth(u) : to, x, z);
}
/** Before its step: its size, its strength and its pace now. */
export function fit(m: Calamity, d: Duty): void {
  swell(m, d);
  const row = m.key ? zRowOf(m.key, -1) : -1;
  const slowed = row >= 0 && Z.slow[row] > 0 ? Math.max(HARD.slowed, slowSpeed(row)) : 1;
  // nobody about: it gets on
  const quick = !m.mark && m.calm > WAY.out ? WAY.hurry : 1;
  d.pace = slowed * quick * (d.wrath > ARENA.time ? 1 + BOND.haste : 1);
  m.hand.might = d.might * bondMight(m);
  for (const a of m.train) a.hand.might = m.hand.might;
}
/** After its step, looking through its lens. */
export function settleDown(m: Calamity, d: Duty, dt: number): void {
  footing(m, dt);
  unstick(m, d);
}
/** Those who have lain dead long enough. */
export function forgetDead(): void {
  for (let i = HUNTERS.length - 1; i >= 0; i--) {
    const m = HUNTERS[i];
    if (m.duty && m.down && m.t > m.clipOf('Death').seconds + LIES) HUNTERS.splice(i, 1);
  }
}
/** One that is called off in its nest was never there. */
export function miscarry(who: number): void {
  const i = HUNTERS.findIndex((m) => m.who === who);
  if (i >= 0 && HUNTERS[i].den) HUNTERS.splice(i, 1);
}
