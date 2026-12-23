// Whom a calamity hunts: soldiers, heroes and buildings behind one shape, and what it may do to each. Heroes are thrown
// half as far and held a moment at most; giants, bosses and walls only bleed.
import { BLD, type Building, bDamage } from '../buildings/buildings.ts';
import { HEFT, heftOf } from '../data/heft.ts';
import { canHit, FLOW_F } from '../sim/faction.ts';
import { dazeSoldier, shoveSoldier, sunderSoldier } from '../units/ailments.ts';
import { SOL, type Soldier, uDamage } from '../units/units.ts';
import { ARENA, omen } from './arena.ts';
import { floorY, LENS, manly, ownX, ownZ } from './lens.ts';

type Kind = 'man' | 'hero' | 'giant' | 'wall';
export interface Prey {
  kind: Kind;
  x: number;
  z: number;
  r: number;
  s?: Soldier;
  b?: Building;
}
const HERO_HOLD = 0.35;
const kindOf = (s: Soldier): Kind => (s.def.hero ? 'hero' : heftOf(s.def) === HEFT.giant ? 'giant' : 'man');
const ofSoldier = (s: Soldier): Prey => ({
  kind: kindOf(s),
  x: ownX(s.x),
  z: ownZ(s.z),
  r: (s.def.guest?.body ?? 0.35) / LENS.k,
  s,
});
const ofBuilding = (b: Building): Prey => ({
  kind: 'wall',
  x: ownX(b.x),
  z: ownZ(b.z),
  r: Math.sqrt(b.cells.length) / 2 / LENS.k,
  b,
});

/** Everybody the horde may strike whose body reaches into the circle, nearest first. */
export function preyNear(x: number, z: number, r: number): Prey[] {
  const out: Prey[] = [];
  for (const s of SOL) if (s.alive && canHit(FLOW_F, s.f)) out.push(ofSoldier(s));
  for (const b of BLD) if (b?.alive && canHit(FLOW_F, b.f)) out.push(ofBuilding(b));
  const d = (p: Prey) => Math.hypot(p.x - x, p.z - z) - p.r;
  return out.filter((p) => d(p) <= r).sort((a, b) => d(a) - d(b));
}
/** Living prey that a move is worth: nobody spits at a wall while men stand about. */
export const nearestPrey = (x: number, z: number, r: number): Prey | undefined => {
  const all = preyNear(x, z, r);
  return all.find((p) => p.kind !== 'wall') ?? all[0];
};
/** Where p is now, in the calamity's own metres. */
export const whereIs = ({ s, x, z }: Prey): { x: number; z: number } => (s ? { x: ownX(s.x), z: ownZ(s.z) } : { x, z });
export const alivePrey = (p: Prey): boolean => !!(p.s?.alive ?? p.b?.alive);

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
const tossed = new WeakMap<Soldier, { at: number; high: number; hangs?: number }>();
/** Sends p `high` metres into the air, as `manly` counts them. */
export function tossPrey(p: Prey, high: number): void {
  if (p.s && p.kind !== 'giant') {
    const up = manly(high) * LENS.k;
    tossed.set(p.s, { at: ARENA.time, high: p.kind === 'hero' ? up / 2 : up });
  }
}
/** Holds p `high` metres up for so long; it goes on from as high as it is. */
export function hangPrey(p: Prey, high: number, hangs: number): void {
  if (p.s && p.kind !== 'giant')
    tossed.set(p.s, { at: ARENA.time, high: manly(high) * LENS.k * (p.kind === 'hero' ? 0.5 : 1), hangs });
}
/** World metres s is off the ground now. */
export function airOf(s: Soldier, now: number): number {
  const t = tossed.get(s);
  if (!t) return 0;
  const { hangs } = t;
  if (hangs !== undefined) {
    const up = Math.min(1, (now - t.at) / 0.35, (hangs + 0.12 - (now - t.at)) / 0.12);
    return t.high * Math.max(0, up) ** 0.6;
  }
  const u = (now - t.at) / Math.sqrt(t.high * 0.36);
  return u > 0 && u < 1 ? 4 * t.high * u * (1 - u) : 0;
}

/** Returns the life it cost. The swallowed leave no body behind. */
export function mangle(p: Prey, dmg: number, swallow = false): number {
  const { s, b } = p;
  const was = s ? s.hp : (b?.hp ?? 0);
  if (s) uDamage(s, dmg, 'siege');
  else if (b) bDamage(b, dmg, 'siege');
  const dead = !alivePrey(p);
  const cost = was - (dead ? 0 : Math.max(0, s ? s.hp : (b?.hp ?? 0)));
  ARENA.dealt += cost;
  if (dead) ARENA.felled++;
  if (dead && swallow && s && !s.def.hero) s.dying = false;
  omen('hit', p.x, floorY(p.x, p.z) + 1.8 / LENS.k, p.z, 0, cost);
  return cost;
}
export function throwPrey(p: Prey, ux: number, uz: number, far: number): void {
  const away = manly(far) * LENS.k;
  if (p.s && p.kind !== 'giant') shoveSoldier(p.s, ux, uz, p.kind === 'hero' ? away / 2 : away);
}
export function holdPrey(p: Prey, seconds: number): void {
  if (p.s && p.kind !== 'giant') dazeSoldier(p.s, p.kind === 'hero' ? Math.min(seconds, HERO_HOLD) : seconds);
}
export function crackPrey(p: Prey, points: number, seconds: number): void {
  if (p.s) sunderSoldier(p.s, points, seconds);
}
/** Carries p towards (x, z) for one step, `speed` m/s; nobody is pulled past it. */
export function dragPrey(p: Prey, x: number, z: number, speed: number, dt: number): void {
  if (!p.s || p.kind === 'giant') return;
  const d = Math.hypot(x - p.x, z - p.z);
  const by = Math.min(d, speed * dt * (p.kind === 'hero' ? 0.5 : 1));
  if (d < 0.05) return;
  p.s.x += ((x - p.x) / d) * by * LENS.k;
  p.s.z += ((z - p.z) / d) * by * LENS.k;
}
