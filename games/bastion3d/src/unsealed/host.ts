// Orders to the living calamities: the first keep the nests of those still to come, then all of them gather on
// different sides of the city and break in together; one that is left alone and weak goes home once.
import { DIRS4 } from '@wc3dev/rts/sim';
import { HORDE_F, hordeTier } from '../ai/horde-state.ts';
import { BLD } from '../buildings/buildings.ts';
import type { Calamity } from '../calamity/calamity.ts';
import type { Post } from '../calamity/duty.ts';
import { through, worldX, worldZ } from '../calamity/lens.ts';
import { HUNTERS } from '../calamity/roll.ts';
import { KINDS } from '../data/calamity-nests.ts';
import { WARHOST } from '../data/calamity-war.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { fDist, nearestFree } from '../world/flow.ts';
import { CAMP, cellIdx, cellX, cellZ } from '../world/grid.ts';
import { likes } from './likes.ts';
import { before, isOut, siteOf } from './seal.ts';
import type { Cradle } from './state.ts';

interface Spot {
  x: number;
  z: number;
}
const { hypot } = Math;
const gap = (a: Spot, b: Spot): number => hypot(a.x - b.x, a.z - b.z);
/** Seconds since the hive was last struck that count as an attack on it. */
const RAID = 6;

const bodyOf = (c: Cradle): Calamity | undefined => HUNTERS.find((m) => m.who === c.who && !m.down);
const placeOf = (m: Calamity): Spot => through(m.hand.lens, () => ({ x: worldX(m.x), z: worldZ(m.z) }));
function send(m: Calamity, { x, z }: Spot, how: Post['how']): void {
  if (!m.duty) return;
  const { post } = m.duty;
  if (post.how !== how || post.x !== x || post.z !== z) m.duty.post = { x, z, how };
}
/** Where they gather on side `k`, if a way leads from there to the city. */
function stageOf(k: number): Spot | undefined {
  const [dx, dz] = DIRS4[k];
  const at = cellIdx(CAMP.x + dx * WARHOST.stage, CAMP.z + dz * WARHOST.stage);
  const c = at < 0 ? -1 : nearestFree(at, (n) => Number.isFinite(fDist[n]));
  return c < 0 ? undefined : { x: cellX(c), z: cellZ(c) };
}
const threatened = (c: Cradle): boolean =>
  SOL.some(
    (s) => s.alive && canHit(HORDE_F, s.f) && gap(s, c) < WARHOST.watch + 8 && !(s.def.hero && G.hero.st.windwalk),
  );
/** Before they set out: whoever is out stands before a nest that is in danger, else before one that breeds. */
function keep(c: Cradle, m: Calamity): void {
  const at = placeOf(m);
  const rank = (o: Cradle): number => gap(o, at) - (threatened(o) ? 1000 : 0) - (o.due ? 200 : 0);
  const nests = G.unsealed.cradles.filter(siteOf).sort((a, b) => rank(a) - rank(b));
  const guard = nests[0] ?? c;
  send(m, before(guard, WARHOST.post), 'hold');
}
function due(alive: readonly Cradle[]): boolean {
  if (!alive.length) return false;
  if (alive.length >= WARHOST.enough || alive.some((c) => G.time - c.born >= WARHOST.waits)) return true;
  return BLD.some((b) => b.alive && b.def.lair && b.f === HORDE_F && b.hp < b.mhp && G.time - b.hitT < RAID);
}
/** Gives c a side of the city: the one it likes best that is not too far and not taken by two already. */
function assign(c: Cradle, m: Calamity): void {
  const at = placeOf(m);
  const wits = hordeTier() >= WARHOST.wits;
  let most = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < DIRS4.length; k++) {
    const stage = stageOf(k);
    const held = G.unsealed.cradles.filter((o) => o !== c && o.who && o.lane === k).length;
    if (!stage || (wits && held >= WARHOST.perSide)) continue;
    const worth = likes(c.kind, k) - gap(stage, at) * 0.05 - held * (wits ? 3 : 1);
    if (worth <= most) continue;
    most = worth;
    c.lane = k;
  }
}
/** World metres a second of m on the march. */
const paceOf = (m: Calamity): number => m.nature.speed * m.hand.lens.k;
const wayLeft = (p: Spot): number => {
  const c = cellIdx(p.x, p.z);
  const d = c < 0 ? Number.POSITIVE_INFINITY : fDist[c];
  return Number.isFinite(d) ? Math.min(d, 3 * WARHOST.stage) : WARHOST.stage;
};
interface Marcher {
  c: Cradle;
  m: Calamity;
  stage: Spot;
}
/** The living with their sides given out. */
function line(alive: readonly Cradle[]): Marcher[] {
  return alive.flatMap((c) => {
    const m = bodyOf(c);
    if (m && c.lane < 0) assign(c, m);
    const stage = c.lane < 0 ? undefined : stageOf(c.lane);
    return m ? [{ c, m, stage: stage ?? placeOf(m) }] : [];
  });
}
/** They break in once all are at their gathering places, or nobody waits any longer. */
function rally(host: readonly Marcher[]): void {
  const u = G.unsealed;
  const there = host.filter(({ m, stage }) => gap(placeOf(m), stage) < WARHOST.near).length;
  if (there && !u.meets) u.meets = G.time;
  if (there === host.length || (u.meets && G.time - u.meets > WARHOST.late)) u.storms = G.time;
}
/** Everybody goes to his side and from there, the slowest first, to the city, so that they strike it together. */
function storm(alive: readonly Cradle[]): void {
  const u = G.unsealed;
  const host = line(alive);
  if (!u.storms) rally(host);
  const time = ({ m, stage }: Marcher): number => wayLeft(stage) / paceOf(m);
  const slowest = Math.max(...host.map(time));
  for (const h of host) {
    const { c, m, stage } = h;
    if (u.storms && !c.goes) {
      if (gap(placeOf(m), stage) < WARHOST.near + 4) c.goes = Math.max(G.time, u.storms + slowest - time(h));
      // whoever came late goes on by himself
      else if (G.time - u.storms > WARHOST.late) c.goes = G.time;
    }
    if (c.goes && G.time >= c.goes) send(m, CAMP, 'storm');
    else send(m, stage, 'march');
  }
}
/** Alone and nearly beaten, it goes home, once. */
function goesHome(c: Cradle, m: Calamity, alive: readonly Cradle[]): boolean {
  const at = placeOf(m);
  if (!c.flees) {
    const near = alive.some((o) => {
      const other = o !== c && bodyOf(o);
      return other && gap(placeOf(other), at) < WARHOST.alone;
    });
    if (c.fled || near || hordeTier() < WARHOST.wits || m.hp > m.full * WARHOST.weak || !siteOf(c)) return false;
    c.fled = c.flees = true;
  }
  const home = before(c, WARHOST.post);
  send(m, home, 'flee');
  if (gap(at, home) < 5) c.flees = false;
  return true;
}
export function warHostStep(): void {
  const u = G.unsealed;
  const alive = u.cradles.filter(isOut);
  if (!alive.length) {
    u.called = u.storms = u.meets = 0;
    return;
  }
  if (!u.called && due(alive)) {
    u.called = G.time;
    EV.emit(
      E.calamityMarch,
      0,
      0,
      0,
      alive.length,
      alive.reduce((bits, c) => bits | (1 << KINDS.indexOf(c.kind)), 0),
    );
  }
  if (u.called) {
    storm(alive);
    return;
  }
  for (const c of alive) {
    const m = bodyOf(c);
    if (m && !goesHome(c, m, alive)) keep(c, m);
  }
}
