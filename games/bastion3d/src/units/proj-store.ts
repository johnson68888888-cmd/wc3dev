// Projectile storage: the packed rows, their shot options and the launch every kind of target shares. Sim only.
import { createPacked, hypot, type Packed, type PackedSave, type PackedSchema } from '@wc3dev/core';
import { ATTACK_TYPES, type AtkType, highGroundMul } from '../data/damage.ts';
import { FLIGHT } from '../data/game.ts';
import { WIND_PROJ } from '../data/proj-wind.ts';
import { DOCTRINE_FX } from '../data/studies.ts';
import { SOLDIER } from '../data/units.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { windAt } from '../weather/wind-sim.ts';
import { groundY } from '../world/heights.ts';
import { noiseAt } from '../zombies/noise.ts';
import { SOL, UNIT_INDEX } from './units.ts';

export const PROJ_MAX = 2048;
/** Negative owners stay building shots for rewards. Distinguish perch releases without a live soldier slot. */
export const PERCH_SOURCE = {
  arrow: -2,
  sniper: -3,
  firebearer: -4,
  frost: -5,
  winter: -6,
  acid: -7,
  D03: -8,
  D04: -9,
  D05: -10,
  spike: -11,
  dock: -12,
} as const;
export const fortShot = (owner: number): boolean =>
  owner === PERCH_SOURCE.D03 || owner === PERCH_SOURCE.D04 || owner === PERCH_SOURCE.D05;
/** What a projectile flies at: a zombie (P.zi), a building (P.ti = id), a soldier (P.ti = slot, P.tid = id), or
 *  nothing any more (its building fell, its soldier died: it lands where it was aimed and hits nothing). */
export const TK = { zombie: 0, bld: 1, sol: 2, gone: 3 } as const;
// module constant for the per-projectile flight (docs/rules/performance.md)
const { k: STONE_K } = WIND_PROJ.stone;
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
  /** another target (TK): building id, or soldier slot and id (proj-foe.ts) */
  tk: Uint8Array,
  ti: Int32Array,
  tid: Int32Array,
  spd: F,
  arc: F,
  /** flight progress 0..1 */
  t: F,
  dmg: F,
  /** attack type, as its ATTACK_TYPES index */
  atk: Uint8Array,
  /** 1: a critical shot (its hit shows as one) */
  crit: Uint8Array,
  sun: Uint8Array,
  splash: F,
  scale: F,
  /** 1: drawn as a round rock (catapult stone) instead of an arrow */
  ember: Uint8Array,
  rock: Uint8Array,
  /** SOL slot and id for kill credit, negative sources store the fort id or zero in oid. */
  own: Int32Array,
  oid: Int32Array,
  /** A boosted perch shot carries its building in oid and the original soldier id here. */
  perch: Int32Array,
  /** the shooter's faction: its splash hits only zombies that faction may attack (sim/faction.ts) */
  f: Uint8Array,
} as const satisfies PackedSchema;
export type ProjSave = PackedSave<typeof P_COLS>;
/** Projectiles in flight: packed rows 0..P.n-1. */
export function isFrostShot(i: number): boolean {
  return P.own[i] === PERCH_SOURCE.frost || P.own[i] === PERCH_SOURCE.winter;
}
export const P: Packed<typeof P_COLS> = createPacked(P_COLS, PROJ_MAX);

/** Only personal arrows and tracers use the shallow exit curve. */
export function directFlight(i: number): boolean {
  const source = P.own[i];
  return !P.rock[i] && (source >= 0 || source === PERCH_SOURCE.arrow || source === PERCH_SOURCE.sniper);
}

/** spd m/s; arc: peak height above the straight line, m (default grows with distance); splash radius, m. */
export interface ProjOpts {
  /** Firing fortification, carried to the presenter even when the shot outlives the tower. */
  site?: BuildingId;
  spd: number;
  arc?: number;
  splash?: number;
  scale?: number;
  ember?: boolean | 'stone';
  rock?: boolean;
  sound?: boolean;
  /** Presentation only, when a building shares a projectile and owner with another. */
  soundSource?: number;
  /** loudness: multiplies ZOMBIE.noiseR (1 when absent); a silent shot (`sound: false`) makes none */
  noise?: number;
}

/** A straight shot gets a different finish from a tower bolt or a lob. */
export function shotKind(i: number): number {
  if (!directFlight(i)) return RAY.none;
  if (P.spd[i] === SOLDIER.sniperShot.spd) return RAY.sniper;
  return P.spd[i] === SOLDIER.rangerShot.spd ? RAY.steel : RAY.none;
}
export const RAY = { none: 0, steel: 1, sniper: 2 } as const;

/** Moves projectile i's landing point (tx, tz) downwind by k × wind strength × its flight distance. */
export function drift(i: number, k: number): void {
  const w = windAt(G.time);
  const d = hypot(P.tx[i] - P.sx[i], P.tz[i] - P.sz[i]) * k * w.amp;
  P.tx[i] += Math.cos(w.dir) * d;
  P.tz[i] += Math.sin(w.dir) * d;
}

/** Fills row i's flight from (sx, sy, sz) to (tx, tz) (its target is already set) and makes the shot's sound. */
export function launch(
  i: number,
  sx: number,
  sy: number,
  sz: number,
  tx: number,
  tz: number,
  dmg: number,
  atk: AtkType,
  o: ProjOpts,
  own: number,
  crit: boolean,
  f: number,
): void {
  P.f[i] = f;
  // A compacted row may previously have flown at another faction. Do not leak
  // inactive target slots or exemptions into a save or the next view snapshot.
  const target = P.tk[i];
  if (target !== TK.zombie) P.zid[i] = 0;
  if (target !== TK.sol) P.tid[i] = 0;
  if (target !== TK.sol && target !== TK.bld) P.ti[i] = 0;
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
  if (o.rock) drift(i, STONE_K);
  P.spd[i] = o.spd;
  P.arc[i] = o.arc ?? Math.min(FLIGHT.arcMax, dist * FLIGHT.arcPerM);
  P.t[i] = 0;
  P.dmg[i] = dmg * highGroundMul(base - groundY(tx, tz));
  P.atk[i] = ATTACK_TYPES.indexOf(atk);
  P.sun[i] = 0;
  P.crit[i] = crit ? 1 : 0;
  P.splash[i] = o.splash ?? 0;
  P.scale[i] = scale;
  P.ember[i] = o.ember === 'stone' ? 2 : o.ember ? 1 : 0;
  P.rock[i] = o.rock ? 1 : 0;
  P.own[i] = own;
  P.perch[i] = 0;
  P.oid[i] = own >= 0 ? SOL[own].id : (o.site ?? 0);
  reportShot(i, o, own, sx, sy, sz, scale, tx, tz, f);
}
function reportShot(
  i: number,
  o: ProjOpts,
  own: number,
  sx: number,
  sy: number,
  sz: number,
  scale: number,
  tx: number,
  tz: number,
  f: number,
): void {
  if (o.sound === false) {
    // Spitting has an audible launch, but does not wake camps.
    if (own === PERCH_SOURCE.acid) EV.emit(E.projFired, sx, sy, sz, scale, own);
    return;
  }
  const source = own < 0 ? (o.soundSource ?? own) : 1 + UNIT_INDEX[SOL[own].def.key];
  if (shotKind(i) === RAY.sniper) EV.emit(E.sniperShot, sx, sy, sz, Math.atan2(tx - sx, tz - sz), source);
  else EV.emit(E.projFired, sx, sy, sz, scale, source);
  noiseAt(sx, sz, (o.noise ?? 1) * shotNoise(f));
}
export function shotNoise(f: number): number {
  return G.doctrines.quiet && f === HUMAN ? DOCTRINE_FX.quiet.noise : 1;
}
