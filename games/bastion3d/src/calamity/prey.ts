// Whom a calamity hunts: soldiers, heroes and buildings behind one shape, and what it may do to each. Heroes are thrown
// half as far and held a moment at most; giants, bosses and walls only bleed.
import { BLD, type Building, bDamage } from '../buildings/buildings.ts';
import { HEFT } from '../data/foe-stats.ts';
import { heftOf } from '../data/heft.ts';
import { canHit } from '../sim/faction.ts';
import { dazeSoldier, shoveSoldier, sunderSoldier } from '../units/ailments.ts';
import { houseKey, houseOf, soldierOf } from '../units/foes.ts';
import { SOL, type Soldier, uDamage } from '../units/units.ts';
import { blockedAt } from '../world/grid.ts';
import { ARENA, omen } from './arena.ts';
import { HAND } from './hand.ts';
import { floorY, LENS, manly, ownX, ownZ } from './lens.ts';
import { onHouse, onMan } from './weight.ts';

type Kind = 'man' | 'hero' | 'giant' | 'wall';
/** Where it was when it was found, in the metres of the lens then looked through; `key` as in units/foes.ts. */
export interface Prey {
  readonly kind: Kind;
  readonly key: number;
  x: number;
  z: number;
  r: number;
}
const HERO_HOLD = 0.35;
const kindOf = (s: Soldier): Kind => (s.def.hero ? 'hero' : heftOf(s.def) === HEFT.giant ? 'giant' : 'man');
/** The soldier p is, if he lives. */
export const manOf = (p: Prey): Soldier | undefined => soldierOf(p.key);
const bodyOf = (s: Soldier): number => (s.def.guest?.body ?? 0.35) / LENS.k;
const wideOf = (b: Building): number => Math.sqrt(b.cells.length) / 2 / LENS.k;

/** Everybody the hand's side may strike whose body reaches into the circle, nearest first. */
export function preyNear(x: number, z: number, r: number): Prey[] {
  const { f } = HAND;
  const found: { p: Prey; d: number }[] = [];
  const add = (kind: Kind, key: number, px: number, pz: number, body: number): void => {
    const d = Math.hypot(px - x, pz - z) - body;
    if (d <= r) found.push({ p: { kind, key, x: px, z: pz, r: body }, d });
  };
  for (const s of SOL) if (s.alive && canHit(f, s.f)) add(kindOf(s), -s.id, ownX(s.x), ownZ(s.z), bodyOf(s));
  for (const b of BLD) if (b?.alive && canHit(f, b.f)) add('wall', houseKey(b), ownX(b.x), ownZ(b.z), wideOf(b));
  return found.sort((a, b) => a.d - b.d).map(({ p }) => p);
}
/** Whoever has that key, if he lives. */
export function preyOf(key: number): Prey | undefined {
  const s = soldierOf(key);
  if (s) return { kind: kindOf(s), key, x: ownX(s.x), z: ownZ(s.z), r: bodyOf(s) };
  const b = houseOf(key);
  return b && { kind: 'wall', key, x: ownX(b.x), z: ownZ(b.z), r: wideOf(b) };
}
/** Living prey that a move is worth: nobody spits at a wall while men stand about. */
export function nearestPrey(x: number, z: number, r: number): Prey | undefined {
  const { f } = HAND;
  let key = 0;
  let near = r;
  const nearer = (d: number): boolean => d < near || (d === near && !key);
  for (const s of SOL) {
    if (!s.alive || !canHit(f, s.f)) continue;
    const d = Math.hypot(ownX(s.x) - x, ownZ(s.z) - z) - bodyOf(s);
    if (nearer(d)) [near, key] = [d, -s.id];
  }
  if (key) return preyOf(key);
  for (const b of BLD) {
    if (!b?.alive || !canHit(f, b.f)) continue;
    const d = Math.hypot(ownX(b.x) - x, ownZ(b.z) - z) - wideOf(b);
    if (nearer(d)) [near, key] = [d, houseKey(b)];
  }
  return key ? preyOf(key) : undefined;
}
/** Where p is now, in the calamity's own metres. */
export function whereIs(p: Prey): { x: number; z: number } {
  const at = soldierOf(p.key);
  return at ? { x: ownX(at.x), z: ownZ(at.z) } : { x: p.x, z: p.z };
}
export const alivePrey = (p: Prey): boolean => !!(soldierOf(p.key) ?? houseOf(p.key));
export const lifeIn = (p: Prey): number => (soldierOf(p.key) ?? houseOf(p.key))?.hp ?? 0;

/** The middle of the crowd p stands in. */
export function thickOf(p: Prey): { x: number; z: number } {
  let { x, z } = whereIs(p);
  for (let k = 0; k < 4; k++) {
    const men = preyNear(x, z, manly(5.5)).filter((q) => q.kind !== 'wall');
    if (!men.length) break;
    x = men.reduce((n, q) => n + q.x, 0) / men.length;
    z = men.reduce((n, q) => n + q.z, 0) / men.length;
  }
  return { x, z };
}
/** Sends p `high` metres into the air, as `manly` counts them. */
export function tossPrey(p: Prey, high: number): void {
  const s = manOf(p);
  if (!s || p.kind === 'giant') return;
  const up = manly(high) * LENS.k;
  ARENA.lifts.set(s.id, { at: ARENA.time, high: p.kind === 'hero' ? up / 2 : up });
}
/** Holds p `high` metres up for so long; it goes on from as high as it is. */
export function hangPrey(p: Prey, high: number, hangs: number): void {
  const s = manOf(p);
  if (!s || p.kind === 'giant') return;
  ARENA.lifts.set(s.id, { at: ARENA.time, high: manly(high) * LENS.k * (p.kind === 'hero' ? 0.5 : 1), hangs });
}
/** Seconds a throw `high` metres up lasts. */
const flight = (high: number): number => Math.sqrt(high * 0.36);
/** World metres s is off the ground now. */
export function airOf(s: Soldier, now: number): number {
  const t = ARENA.lifts.get(s.id);
  if (!t) return 0;
  const { hangs } = t;
  if (hangs !== undefined) {
    const up = Math.min(1, (now - t.at) / 0.35, (hangs + 0.12 - (now - t.at)) / 0.12);
    return t.high * Math.max(0, up) ** 0.6;
  }
  const u = (now - t.at) / flight(t.high);
  return u > 0 && u < 1 ? 4 * t.high * u * (1 - u) : 0;
}
/** Those who have come down are no longer kept. */
export function landTossed(): void {
  for (const [id, { at, high, hangs }] of ARENA.lifts)
    if (ARENA.time - at > (hangs === undefined ? flight(high) : hangs + 0.12) + 0.1) ARENA.lifts.delete(id);
}

/** Returns the life it cost. The swallowed leave no body behind. */
export function mangle(p: Prey, dmg: number, swallow = false): number {
  const s = manOf(p);
  const b = s ? undefined : houseOf(p.key);
  const was = (s ?? b)?.hp ?? 0;
  if (s) uDamage(s, onMan(s, dmg, p.kind === 'giant'), 'siege', HAND.f);
  else if (b) bDamage(b, onHouse(dmg), 'siege', HAND.f);
  const dead = !(s ?? b)?.alive;
  const cost = was - (dead ? 0 : Math.max(0, (s ?? b)?.hp ?? 0));
  ARENA.dealt += cost;
  if (dead) ARENA.felled++;
  if (dead && swallow && s && !s.def.hero) s.dying = false;
  omen('hit', p.x, floorY(p.x, p.z) + 1.8 / LENS.k, p.z, 0, cost);
  return cost;
}
export function throwPrey(p: Prey, ux: number, uz: number, far: number): void {
  const away = manly(far) * LENS.k;
  const s = manOf(p);
  if (s && p.kind !== 'giant') shoveSoldier(s, ux, uz, p.kind === 'hero' ? away / 2 : away);
}
export function holdPrey(p: Prey, seconds: number): void {
  const s = manOf(p);
  if (s && p.kind !== 'giant') dazeSoldier(s, p.kind === 'hero' ? Math.min(seconds, HERO_HOLD) : seconds);
}
export function crackPrey(p: Prey, points: number, seconds: number): void {
  const s = manOf(p);
  if (s) sunderSoldier(s, points, seconds);
}
/** Moves s by (dx, dz) world metres unless that would put him into a wall, water or rock. */
export function nudge(s: Soldier, dx: number, dz: number): void {
  if (blockedAt(s.x + dx, s.z + dz) && !blockedAt(s.x, s.z)) return;
  s.x += dx;
  s.z += dz;
}
/** Carries p towards (x, z) for one step, `speed` m/s; nobody is pulled past it. */
export function dragPrey(p: Prey, x: number, z: number, speed: number, dt: number): void {
  const s = manOf(p);
  if (!s || p.kind === 'giant') return;
  const d = Math.hypot(x - p.x, z - p.z);
  const by = Math.min(d, speed * dt * (p.kind === 'hero' ? 0.5 : 1));
  if (d < 0.05) return;
  nudge(s, ((x - p.x) / d) * by * LENS.k, ((z - p.z) / d) * by * LENS.k);
}
