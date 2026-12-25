// The mind of a calamity on a map: it goes where it is posted, picks the victim worth most to it, gives up those it
// cannot catch, breaks what bars its way, and mends once it is left alone. On show it follows calamity.ts instead.

import type { Building } from '../buildings/buildings.ts';
import { kindOf } from '../data/calamity-nests.ts';
import { BOND, HARD, HUNT, TASTES, type Taste } from '../data/calamity-war.ts';
import { HEFT } from '../data/foe-stats.ts';
import { heftOf } from '../data/heft.ts';
import { byHero } from '../meta/run-stats.ts';
import { G } from '../sim/game-state.ts';
import { houseKey, houseOf, soldierOf } from '../units/foes.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { ARENA } from './arena.ts';
import type { Calamity } from './calamity.ts';
import { answer } from './chorus.ts';
import { type Duty, duels } from './duty.ts';
import { LENS, worldX, worldZ } from './lens.ts';
import { alivePrey, type Prey, preyNear, preyOf, whereIs } from './prey.ts';
import { choice } from './reach.ts';
import { HUNTERS } from './roll.ts';
import { barrier, clearTo, tread } from './war-path.ts';

const { hypot, max, min } = Math;
/** Those who fight on the map now and may be struck. */
export const kindred = (): Calamity[] => HUNTERS.filter((m) => m.duty && !m.down && !m.den);
/** How many of its kin strengthen it. */
export const bond = (m: Calamity): number => (m.duty && !m.den ? max(0, kindred().length - 1) : 0);

/** What a wound costs it: less while its kin live, never more than a small share of its life at once, and
 *  from a hero only so much within a while. */
export function hideOf(m: Calamity, dmg: number): number {
  if (!m.duty) return dmg;
  const wound = min(dmg * (1 - BOND.hide * bond(m)), m.full * HARD.wound);
  return byHero() ? duels(m.duty, wound, m.full, ARENA.time) : wound;
}
export const bondMight = (m: Calamity): number => 1 + BOND.might * bond(m);

const tasteOfHouse = (b: Building, taste: Taste, guarded: boolean): number => {
  const { def, st } = b;
  if (def.wall) return taste.wall;
  // the heart of the city falls when little else stands about it
  if (def.key === 'cc') return taste.house * HUNT.heart;
  if (st.dmg) return taste.gun * (guarded ? 1 : HUNT.bare);
  return def.ig || def.iw || def.key === 'saw' ? taste.work : taste.house;
};
function tasteOfMan(s: Soldier, taste: Taste): number {
  const { def } = s;
  if (def.hero) return taste.hero * (s.hp < def.hp * HUNT.weakAt ? HUNT.weak : 1);
  if (def.guest || heftOf(def) === HEFT.giant) return taste.giant;
  const heals = def.key === 'priest' || def.key === 'ivory-priestess' || def.key === 'sky-mender';
  return (def.melee ? taste.front : taste.shot) * (heals ? HUNT.healer : 1);
}
/** Nobody stands by that gun. */
const manned = (b: Building): boolean => SOL.some((s) => s.alive && hypot(s.x - b.x, s.z - b.z) < HUNT.bareR);
/** What p is worth to it from here. */
function worthOf(m: Calamity, p: Prey, taste: Taste): number {
  const s = soldierOf(p.key);
  const b = s ? undefined : houseOf(p.key);
  if (s?.def.hero && G.hero.st.windwalk > 0) return 0;
  const own = s ? tasteOfMan(s, taste) : b ? tasteOfHouse(b, taste, !!b.st.dmg && manned(b)) : 0;
  return own * 0.5 ** ((m.distance(p) * LENS.k) / HUNT.half);
}
/** World metres round it, or round its post, in which it cares for anybody. */
const CARE: Readonly<Record<Duty['post']['how'], number>> = { hold: 34, march: 13, storm: 48, flee: 0 };
function within(m: Calamity, d: Duty, p: Prey): boolean {
  const { how, x, z } = d.post;
  // whoever comes close is dealt with, wherever the post is
  const r = how === 'hold' ? CARE.march : CARE[how];
  return m.distance(p) * LENS.k < r || (how === 'hold' && hypot(worldX(p.x) - x, worldZ(p.z) - z) < CARE.hold);
}
/** The best victim in its care. It keeps the one it has unless another is much better. */
function pick(m: Calamity, d: Duty): Prey | undefined {
  const now = ARENA.time;
  for (const [key, until] of d.spurned) if (until <= now) d.spurned.delete(key);
  const taste = TASTES[kindOf(m.form)];
  const old = m.mark && preyOf(m.mark.key);
  let best: Prey | undefined;
  let most = 0;
  for (const p of preyNear(m.x, m.z, max(CARE[d.post.how], CARE.hold * 2) / LENS.k)) {
    if (d.spurned.has(p.key) || !within(m, d, p)) continue;
    // on the march nobody stops for a wall that is not in the way
    if (d.post.how === 'march' && p.kind === 'wall') continue;
    const worth = worthOf(m, p, taste) * (p.key === old?.key ? HUNT.better : 1);
    if (worth <= most) continue;
    most = worth;
    best = p;
  }
  return best;
}
/** So near its next move reaches it. */
const caught = (m: Calamity, p: Prey): boolean => m.distance(p) <= m.nature.close * 1.15;
/** Metres from what bars its way at which it no longer does. */
const PAST = 30;
function barred(m: Calamity, d: Duty): boolean {
  const wall = d.bars ? preyOf(d.bars) : undefined;
  if (!wall || m.distance(wall) * LENS.k > PAST) d.bars = 0;
  else m.mark = wall;
  return !!d.bars;
}
function look(m: Calamity, d: Duty): void {
  const now = ARENA.time;
  if (barred(m, d)) {
    d.sees = true;
    return;
  }
  const { mark } = m;
  d.sees = !!mark && clearTo(m, mark);
  if (mark && ((d.sees && caught(m, mark)) || !alivePrey(mark))) d.since = now;
  if (mark && now - d.since > HUNT.gives) {
    d.spurned.set(mark.key, now + HUNT.spurns);
    m.mark = undefined;
    d.look = now;
  }
  if (now < d.look) {
    // the same one, where he is now
    if (m.mark) m.mark = preyOf(m.mark.key);
    return;
  }
  d.look = now + HUNT.look;
  const next = pick(m, d);
  if (next?.key !== m.mark?.key) d.since = now;
  m.mark = next;
}
/** Up to its mark, by a way it can walk; a wall between them becomes the mark. */
function close(m: Calamity, d: Duty, mark: Prey, dt: number): void {
  const { x, z } = whereIs(mark);
  const [wx, wz] = [worldX(x), worldZ(z)];
  if (tread(m, d, wx, wz, dt, mark.r * LENS.k)) return;
  const wall = barrier(worldX(m.x), worldZ(m.z), wx, wz, m.hand.f);
  if (wall && houseKey(wall) !== mark.key) d.bars = houseKey(wall);
  else {
    // no way to it at all
    d.spurned.set(mark.key, ARENA.time + HUNT.spurns);
    m.mark = undefined;
    m.stand();
  }
}
/** Moves for which nothing between it and its mark matters. */
const OVER: ReadonlySet<string> = new Set(['Burrow', 'Starfall', 'Swap']);
function attack(m: Calamity, d: Duty, mark: Prey, dt: number): void {
  const move = m.rest <= 0 ? choice(m) : undefined;
  if (move && (d.sees || OVER.has(move))) m.start(move);
  else if (!d.sees || m.distance(mark) > m.nature.close) close(m, d, mark, dt);
  else if (m.face(mark.x, mark.z, dt) > 0.2) m.go(mark.x, mark.z, dt);
  else m.stand();
}
/** How near its post it is content. */
const HOME = 3;
/** One step of a calamity that does nothing else just now. */
export function wage(m: Calamity, d: Duty, dt: number): void {
  if (m.calm > HARD.calm) m.hp = min(m.full, m.hp + m.full * HARD.mends * dt);
  if (answer(m, dt)) return;
  look(m, d);
  if (m.mark) {
    attack(m, d, m.mark, dt);
    return;
  }
  const { x, z } = d.post;
  if (hypot(worldX(m.x) - x, worldZ(m.z) - z) < HOME) {
    m.stand();
    return;
  }
  if (tread(m, d, x, z, dt)) return;
  const wall = barrier(worldX(m.x), worldZ(m.z), x, z, m.hand.f);
  if (wall) d.bars = houseKey(wall);
  else m.stand();
}
