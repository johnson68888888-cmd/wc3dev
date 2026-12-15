// Projectiles (arrows, ballista bolts, catapult stones): flight toward a zombie, hit or splash on arrival. Sim only.
import { createPacked, hypot, lerp, type Packed, type PackedSave, type PackedSchema } from '@wc3dev/core';
import { BOON_VAL } from '../data/boons.ts';
import { ATTACK_TYPES, type AtkType, highGroundMul, SPELL_ATK } from '../data/damage.ts';
import { FLIGHT } from '../data/game.ts';
import { WIND_PROJ } from '../data/proj-wind.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { arc, heroKill, heroShotLanded, heroSteal } from '../gear/legend.ts';
import { SRC, setSrc } from '../meta/run-stats.ts';
import { boonCount } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { windAt } from '../weather/wind-sim.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { shotCellBlocked } from '../world/vision.ts';
import { noiseAt } from '../zombies/noise.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { zDamage, zDamageArea, zDodges } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { firePotBurst } from './firebearer.ts';
import { rankPromote } from './soldier-rank.ts';
import { SOL, type Soldier } from './units.ts';

export const PROJ_MAX = 600;
// module constant for the per-projectile flight (docs/rules/performance.md)
const { hitY: HIT_Y } = FLIGHT;
const { k: STONE_K } = WIND_PROJ.stone;
const { k: ARROW_K } = WIND_PROJ.arrow;
const F = Float64Array;
const P_COLS = {
  /** start, target and current position; o* = position one step ago (the view orients arrows with it) */
  sx: F,
  sy: F,
  sz: F,
  tx: F,
  tz: F,
  x: F,
  y: F,
  z: F,
  ox: F,
  oy: F,
  oz: F,
  /** target zombie row (-1 once it died) and id (rows move when zombies are removed) */
  zi: Int32Array,
  zid: Int32Array,
  spd: F,
  arc: F,
  /** flight progress 0..1 */
  t: F,
  dmg: F,
  /** attack type, as its ATTACK_TYPES index */
  atk: Uint8Array,
  /** 1: a critical shot (its hit shows as one) */
  crit: Uint8Array,
  splash: F,
  scale: F,
  /** 1: drawn as a round rock (catapult stone) instead of an arrow */
  rock: Uint8Array,
  /** shooter's SOL slot (-1: a building) and id: a kill counts for that soldier if the slot still holds it */
  own: Int32Array,
  oid: Int32Array,
  /** the shooter's faction: its splash hits only zombies that faction may attack (sim/faction.ts) */
  f: Uint8Array,
} as const satisfies PackedSchema;
export type ProjSave = PackedSave<typeof P_COLS>;
/** Projectiles in flight: packed rows 0..P.n-1. */
export const P: Packed<typeof P_COLS> = createPacked(P_COLS, PROJ_MAX);

/** spd m/s; arc: peak height above the straight line, m (default grows with distance); splash radius, m. */
export interface ProjOpts {
  spd: number;
  arc?: number;
  splash?: number;
  scale?: number;
  rock?: boolean;
  sound?: boolean;
  /** loudness: multiplies ZOMBIE.noiseR (1 when absent); a silent shot (`sound: false`) makes none */
  noise?: number;
}

/** Row of projectile i's target while it lives (followed when its row moves); -1 for good once it dies. */
function target(i: number): number {
  if (P.zi[i] < 0) return -1;
  const zi = zRowOf(P.zid[i], P.zi[i]);
  P.zi[i] = zi >= 0 && Z.state[zi] !== ZSTATE.dying ? zi : -1;
  return P.zi[i];
}

/** Moves projectile i's landing point (tx, tz) downwind by k × wind strength × its flight distance. */
function drift(i: number, k: number): void {
  const w = windAt(G.time);
  const d = hypot(P.tx[i] - P.sx[i], P.tz[i] - P.sz[i]) * k * w.amp;
  P.tx[i] += Math.cos(w.dir) * d;
  P.tz[i] += Math.sin(w.dir) * d;
}

/**
 * Fires an atk-type shot of dmg (scaled by the height gap to the target) at zombie row zi; `own`: shooter's SOL slot
 * (-1: a building); `crit`: a crit; `f`: the shooter's faction (default: the soldier's, else the player's).
 */
export function fireProj(
  sx: number,
  sy: number,
  sz: number,
  zi: number,
  dmg: number,
  atk: AtkType,
  o: ProjOpts,
  own = -1,
  crit = false,
  f: number = own >= 0 ? SOL[own].f : HUMAN,
): void {
  const i = P.add();
  if (i < 0) return;
  P.f[i] = f;
  const tx = Z.x[zi];
  const tz = Z.z[zi];
  const dist = hypot(tx - sx, tz - sz) + 0.01;
  const scale = o.scale ?? 1;
  const base = groundY(sx, sz);
  const gy = sy + base;
  P.sx[i] = sx;
  P.x[i] = sx;
  P.ox[i] = sx;
  P.sy[i] = gy;
  P.y[i] = gy;
  P.oy[i] = gy;
  P.sz[i] = sz;
  P.z[i] = sz;
  P.oz[i] = sz;
  P.tx[i] = tx;
  P.tz[i] = tz;
  P.zi[i] = zi;
  P.zid[i] = Z.id[zi];
  if (o.rock) drift(i, STONE_K);
  P.spd[i] = o.spd;
  P.arc[i] = o.arc ?? Math.min(FLIGHT.arcMax, dist * FLIGHT.arcPerM);
  P.t[i] = 0;
  P.dmg[i] = dmg * highGroundMul(base - groundY(tx, tz));
  P.atk[i] = ATTACK_TYPES.indexOf(atk);
  P.crit[i] = crit ? 1 : 0;
  P.splash[i] = o.splash ?? 0;
  P.scale[i] = scale;
  P.rock[i] = o.rock ? 1 : 0;
  P.own[i] = own;
  P.oid[i] = own >= 0 ? SOL[own].id : 0;
  if (o.sound === false) return;
  EV.emit(E.projFired, sx, sy, sz, scale);
  noiseAt(sx, sz, o.noise ?? 1);
}

/** Moves projectile i one step; true when it arrived. */
function fly(i: number, dt: number): boolean {
  const homing = P.zi[i] >= 0;
  const zi = target(i);
  if (zi >= 0) {
    P.tx[i] = Z.x[zi];
    P.tz[i] = Z.z[zi];
    if (P.rock[i] === 1) drift(i, STONE_K);
  } else if (homing && P.rock[i] === 0) drift(i, ARROW_K);
  const sx = P.sx[i];
  const sz = P.sz[i];
  const tx = P.tx[i];
  const tz = P.tz[i];
  const d = hypot(tx - sx, tz - sz) + 0.01;
  const pt = P.t[i] + (dt * P.spd[i]) / Math.max(d, 1);
  P.t[i] = pt;
  const t = Math.min(1, pt);
  P.ox[i] = P.x[i];
  P.oy[i] = P.y[i];
  P.oz[i] = P.z[i];
  P.x[i] = lerp(sx, tx, t);
  P.z[i] = lerp(sz, tz, t);
  P.y[i] = lerp(P.sy[i], groundY(tx, tz) + HIT_Y, t) + P.arc[i] * Math.sin(Math.PI * t);
  return pt >= 1;
}

const { tree: TREE } = CELL;
const NEAR = 1.5;
const SAMPLE = 0.5;

/** Projectile i crossed a cell that stops a shot (vision.ts shotCellBlocked) during its last step, not near the
 *  shooter and not the target's own cell (a shooter high above the target shoots over trees): moves it to that
 *  point and returns true. */
function blockedInFlight(i: number): boolean {
  const c0 = cellIdx(P.sx[i], P.sz[i]);
  const goal = cellIdx(P.tx[i], P.tz[i]);
  const n = Math.ceil(hypot(P.x[i] - P.ox[i], P.z[i] - P.oz[i]) / SAMPLE);
  for (let k = 1; k <= n; k++) {
    const f = k / n;
    const x = lerp(P.ox[i], P.x[i], f);
    const z = lerp(P.oz[i], P.z[i], f);
    const c = cellIdx(x, z);
    if (c < 0 || c === goal || hypot(x - P.sx[i], z - P.sz[i]) < NEAR) continue;
    const high = gBlock[c] === TREE && highGroundMul(groundY(P.sx[i], P.sz[i]) - groundY(P.tx[i], P.tz[i])) > 1;
    if (!shotCellBlocked(c, c0, high)) continue;
    P.y[i] = lerp(P.oy[i], P.y[i], f);
    P.x[i] = x;
    P.z[i] = z;
    return true;
  }
  return false;
}

/** Projectile i's splash at (x, z): zombies in radius take it; a firebearer's pot (its owner still in the slot, as
 *  land() checks) sets them and the ground alight. */
function explode(i: number, x: number, z: number, splash: number): void {
  const atk = ATTACK_TYPES[P.atk[i]] as AtkType;
  const bolt = P.own[i] < 0 && P.rock[i] === 0 ? target(i) : -1; // a ballista bolt's zombie (stones never chain)
  zDamageArea(x, z, splash, P.dmg[i], atk, P.f[i]);
  if (bolt >= 0) buildingHit(bolt);
  const s = P.own[i] >= 0 ? SOL[P.own[i]] : undefined;
  if (s?.id === P.oid[i] && s.def.key === 'firebearer') firePotBurst(x, z);
}

/** Moves every projectile; arrivals deal damage and are removed (swap with the last, order is still seeded). A
 *  projectile that crosses a blocking cell ends there: a splash shot explodes, any other is gone. */
export function stepProjs(dt: number): void {
  for (let i = P.n - 1; i >= 0; i--) {
    const arrived = fly(i, dt);
    const stopped = blockedInFlight(i);
    if (!arrived && !stopped) continue;
    const x = P.x[i];
    const z = P.z[i];
    const splash = P.splash[i];
    setSrc(P.own[i] >= 0 ? SRC.soldier : splash > 0 ? SRC.siege : SRC.tower);
    if (splash > 0) {
      explode(i, x, z, splash);
      EV.emit(E.splash, x, 0, z, splash);
      noiseAt(x, z, ZOMBIE.noiseImpact);
    } else if (!stopped && target(i) >= 0 && !zDodges(P.zi[i])) land(i);
    P.remove(i);
  }
}

/** Projectile i hits its zombie (an owner that died and was replaced since gets no credit). */
function land(i: number): void {
  const s = P.own[i] >= 0 ? SOL[P.own[i]] : undefined;
  strike(P.zi[i], P.dmg[i], ATTACK_TYPES[P.atk[i]] as AtkType, P.crit[i] === 1, s?.id === P.oid[i] ? s : undefined);
}

/** A tower arrow or ballista bolt hit zombie zi: the towerBolt boon may chain lightning from it. */
function buildingHit(zi: number): void {
  if (boonCount('towerBolt') > 0 && SR.boons() < BOON_VAL.towerBolt.chance) {
    const B = BOON_VAL.towerBolt;
    arc(zi, B.jumps, B.r, B.dmg, SPELL_ATK, false);
  }
}

/** Soldier s's atk shot or blow hits zombie zi: a kill counts for s; applies boons and hero legend effects. */
export function strike(zi: number, dmg: number, atk: AtkType, crit: boolean, s: Soldier | undefined): void {
  if (s) setSrc(s.def.hero ? SRC.hero : SRC.soldier);
  const kill = zDamage(zi, dmg, atk, crit);
  if (!kill && boonCount('frostArrows') > 0) zStatusAdd(zi, 'slow', BOON_VAL.frostArrows.dur);
  if (!s) {
    buildingHit(zi);
    return;
  }
  if (!s.def.hero) {
    const vamp = boonCount('vampArmy');
    if (vamp > 0 && s.alive) s.hp = Math.min(s.def.hp, s.hp + dmg * BOON_VAL.vampArmy.steal * vamp);
    if (kill) {
      s.kills++;
      rankPromote(s);
    }
    return;
  }
  if (kill) heroKill(zi);
  heroSteal(dmg);
  heroShotLanded(zi, crit, dmg);
}
