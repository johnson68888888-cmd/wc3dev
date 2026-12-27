// Projectiles (arrows, ballista bolts, catapult stones): flight toward a zombie, hit or splash on arrival. Sim only.

import { hypot, lerp } from '@wc3dev/core';
import { SUN_ARROW } from '../data/awakening.ts';
import { ATTACK_TYPES, type AtkType, highGroundMul } from '../data/damage.ts';
import { FIRE } from '../data/fire.ts';
import { FLIGHT } from '../data/game.ts';
import { WIND_PROJ } from '../data/proj-wind.ts';
import { SHOTS } from '../data/shots.ts';
import { DOCTRINE_FX } from '../data/studies.ts';
import { FIRE_STONE } from '../data/upgrades.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { lightGround } from '../fire/fire-spread.ts';
import { heroKill, heroShotLanded, heroSteal } from '../gear/legend.ts';
import { winterHit } from '../gear/winter.ts';
import { SRC, setSrc } from '../meta/run-stats.ts';
import { E, EV, SPLASH_KIND } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { entry, inKnell, stasis } from '../sim/stasis.ts';
import { CELL, cellIdx, gBld, gBlock } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { shotCellBlocked } from '../world/vision.ts';
import { noiseAt } from '../zombies/noise.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { BLAME, zDamage, zDamageArea, zDodges } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { firePotBurst, mortarBurst } from './firebearer.ts';
import { flightHeight, flightProgress } from './flight.ts';
import { foeLand, foeTrack } from './proj-foe.ts';
import {
  directFlight,
  drift,
  fortShot,
  isFrostShot,
  launch,
  P,
  PERCH_SOURCE,
  type ProjOpts,
  RAY,
  shotKind,
  shotNoise,
  TK,
} from './proj-store.ts';
import { rankPromote } from './soldier-rank.ts';
import { fieldHit, perchHit } from './troop-hit.ts';
import { SOL, type Soldier } from './units.ts';

export { P, PROJ_MAX, type ProjOpts, type ProjSave } from './proj-store.ts';

// module constants for the per-projectile flight (docs/rules/performance.md)
const { hitY: HIT_Y } = FLIGHT;
const { k: STONE_K } = WIND_PROJ.stone;
const { k: ARROW_K } = WIND_PROJ.arrow;

/** Row of projectile i's target while it lives (followed when its row moves); -1 for good once it dies. */
function target(i: number): number {
  if (P.zi[i] < 0) return -1;
  const zi = zRowOf(P.zid[i], P.zi[i]);
  P.zi[i] = zi >= 0 && Z.state[zi] !== ZSTATE.dying ? zi : -1;
  return P.zi[i];
}

/**
 * Fires an atk-type shot of dmg (scaled by the height gap to the target) at zombie row zi; `own`: shooter's SOL slot
 * (negative: a building); `crit`: a crit; `f`: the shooter's faction (default: the soldier's, else the player's).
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
  sun = 0,
): number {
  const i = P.add();
  if (i < 0) return i;
  P.zi[i] = zi;
  P.zid[i] = Z.id[zi];
  P.tk[i] = TK.zombie;
  launch(i, sx, sy, sz, Z.x[zi], Z.z[zi], dmg, atk, o, own, crit, f);
  P.sun[i] = sun;
  return i;
}

/** Moves projectile i one step; true when it arrived. */
function fly(i: number, dt: number, field: Soldier | null): boolean {
  const homing = P.zi[i] >= 0;
  const zi = target(i);
  if (P.tk[i] !== TK.zombie) foeTrack(i);
  else if (zi >= 0) {
    P.tx[i] = Z.x[zi];
    P.tz[i] = Z.z[zi];
    if (P.rock[i] === 1) drift(i, STONE_K);
  } else if (homing && P.rock[i] === 0) drift(i, ARROW_K);
  const sx = P.sx[i];
  const sz = P.sz[i];
  const tx = P.tx[i];
  const tz = P.tz[i];
  let t = flightProgress(P.t[i], P.spd[i], hypot(tx - sx, tz - sz), dt);
  let x = lerp(sx, tx, t);
  let z = lerp(sz, tz, t);
  P.ox[i] = P.x[i];
  P.oy[i] = P.y[i];
  P.oz[i] = P.z[i];
  if (field) {
    // Clip the actual segment, including any movement of a homing shot's target.
    const k = entry(field, P.x[i], P.z[i], x - P.x[i], z - P.z[i]);
    if (k < 1) {
      t = lerp(P.t[i], t, k);
      x = lerp(P.x[i], x, k);
      z = lerp(P.z[i], z, k);
    }
  }
  P.t[i] = t;
  P.x[i] = x;
  P.z[i] = z;
  P.y[i] = P.sy[i] + flightHeight(t, P.arc[i], groundY(tx, tz) + HIT_Y - P.sy[i], directFlight(i));
  return t >= 1 && !inKnell(field, x, z);
}

const { tree: TREE } = CELL;
const NEAR = 1.5;
const SAMPLE = 0.5;

/** Projectile i crossed a cell that stops a shot (vision.ts shotCellBlocked) during its last step, not near the
 *  shooter and not the target's own cell (a shooter high above the target shoots over trees): moves it to that
 *  point and returns true. */
function blockedInFlight(i: number): boolean {
  const n = Math.ceil(hypot(P.x[i] - P.ox[i], P.z[i] - P.oz[i]) / SAMPLE);
  for (let k = 1; k <= n; k++) {
    const f = k / n;
    const x = lerp(P.ox[i], P.x[i], f);
    const z = lerp(P.oz[i], P.z[i], f);
    const c = cellIdx(x, z);
    if (c < 0 || gBlock[c] === CELL.free) continue;
    if (
      c === cellIdx(P.tx[i], P.tz[i]) ||
      (P.tk[i] === TK.bld && gBld[c] === P.ti[i]) ||
      hypot(x - P.sx[i], z - P.sz[i]) < NEAR
    )
      continue;
    const high = gBlock[c] === TREE && highGroundMul(groundY(P.sx[i], P.sz[i]) - groundY(P.tx[i], P.tz[i])) > 1;
    if (!shotCellBlocked(c, cellIdx(P.sx[i], P.sz[i]), high)) continue;
    P.y[i] = lerp(P.oy[i], P.y[i], f);
    P.x[i] = x;
    P.z[i] = z;
    return true;
  }
  return false;
}

/** Projectile i's splash at (x, z): zombies in radius take it; a firebearer's pot (its owner still in the slot, as
 *  land() checks) sets them and the ground alight. */
function explode(i: number, x: number, z: number, splash: number): boolean {
  const atk = ATTACK_TYPES[P.atk[i]] as AtkType;
  const s = P.own[i] >= 0 ? SOL[P.own[i]] : undefined;
  const pot = s?.id === P.oid[i] && s.def.key === 'firebearer';
  const slow =
    P.own[i] === PERCH_SOURCE.frost ? SHOTS.frostSpeed : P.own[i] === PERCH_SOURCE.winter ? SHOTS.winterSpeed : 0;
  zDamageArea(x, z, splash, P.dmg[i], atk, P.f[i], pot || !!P.ember[i], slow, P.f[i] === HUMAN && isFrostShot(i));
  if (P.tk[i] !== TK.zombie && (!P.ember[i] || P.t[i] >= 1)) foeLand(i);
  if (P.ember[i]) {
    if (P.ember[i] === 2) lightGround(x, z, FIRE_STONE.radius, Math.round(FIRE_STONE.duration / FIRE.tick));
    else mortarBurst(x, z, P.f[i]);
    return true;
  }
  if (pot) firePotBurst(x, z, P.f[i]);
  return pot;
}

// A point-blank shot can be removed on its firing tick. Preserve that segment for the presenter.
function shortFlight(i: number): void {
  if (fortShot(P.own[i])) {
    EV.emit(E.fortContact, P.x[i], P.y[i] - groundY(P.x[i], P.z[i]), P.z[i], P.own[i], P.oid[i]);
    return;
  }
  if (P.sun[i]) return;
  const kind = shotKind(i);
  if (kind) {
    EV.emit(E.rayStart, P.sx[i], P.sy[i], P.sz[i], P.tk[i] === TK.zombie ? P.zid[i] : -1, kind);
    // The view has no projectile row for a round which crossed its full path in this step.
    const substep =
      kind === RAY.sniper && P.ox[i] === P.sx[i] && P.oz[i] === P.sz[i]
        ? hypot(P.x[i] - P.sx[i], P.z[i] - P.sz[i]) / P.spd[i]
        : 0;
    EV.emit(E.rayEnd, P.x[i], P.y[i], P.z[i], substep, kind);
  } else if (!P.rock[i] && P.own[i] >= 0 && P.ox[i] === P.sx[i] && P.oz[i] === P.sz[i])
    EV.emit(E.shortShot, P.x[i], P.y[i], P.z[i], P.oid[i], P.own[i]);
}

/** Moves every projectile; arrivals deal damage and are removed (swap with the last, order is still seeded). A
 *  projectile that crosses a blocking cell ends there: a splash shot explodes, any other is gone. */
export function stepProjs(dt: number): void {
  const field = stasis();
  for (let i = P.n - 1; i >= 0; i--) {
    if (inKnell(field, P.x[i], P.z[i])) continue;
    const arrived = fly(i, dt, field);
    const stopped = blockedInFlight(i);
    if (!arrived && !stopped) continue;
    const x = P.x[i];
    const z = P.z[i];
    const splash = P.splash[i];
    shortFlight(i);
    setSrc(P.own[i] >= 0 ? SRC.soldier : splash > 0 ? SRC.siege : SRC.tower);
    if (splash > 0) {
      splashAt(i, x, z, splash);
    } else if (!stopped) land(i);
    P.remove(i);
  }
}

/**
 * Projectile i hits its target unless its zombie is gone or dodges (an owner that died and was replaced since gets no
 * credit).
 */
function land(i: number): void {
  if (P.tk[i] !== TK.zombie) {
    foeLand(i);
    return;
  }
  const mine = P.f[i] === HUMAN;
  const pierce = mine && !!G.doctrines.pierce && shotKind(i) === RAY.sniper;
  if (target(i) < 0 || (!pierce && zDodges(P.zi[i]))) return;
  if (
    mine &&
    G.doctrines.barb &&
    shotKind(i) === RAY.steel &&
    (!Z.slow[P.zi[i]] || Z.slowK[P.zi[i]] >= DOCTRINE_FX.barb.pace)
  )
    zStatusAdd(P.zi[i], 'slow', DOCTRINE_FX.barb.time, DOCTRINE_FX.barb.pace);
  const s = P.own[i] >= 0 ? SOL[P.own[i]] : undefined;
  const sun = P.sun[i];
  if (sun) {
    EV.emit(E.sunOrigin, P.sx[i], P.sy[i], P.sz[i], P.arc[i], sun);
    EV.emit(E.sunImpact, P.x[i], P.y[i], P.z[i], P.crit[i], sun);
  }
  BLAME.f = P.f[i];
  const life = Z.hp[P.zi[i]];
  strike(
    P.zi[i],
    P.dmg[i],
    ATTACK_TYPES[P.atk[i]] as AtkType,
    P.crit[i] === 1,
    s?.id === P.oid[i] ? s : undefined,
    sun > SUN_ARROW.main,
    pierce,
    mine && P.own[i] === -1,
  );
  BLAME.f = -1;
  if (P.perch[i]) perchHit(i, P.zi[i], life);
  else if (s?.def.boost && s.id === P.oid[i] && !sun) fieldHit(s, P.zi[i], life, P.dmg[i], P.sx[i], P.sz[i]);
}

/** Soldier s's atk shot or blow hits zombie zi: a kill counts for s; applies hero legend effects. */
export function strike(
  zi: number,
  dmg: number,
  atk: AtkType,
  crit: boolean,
  s: Soldier | undefined,
  side = false,
  pierce = false,
  tower = false,
): void {
  if (s) setSrc(s.def.hero ? SRC.hero : SRC.soldier, !!s.def.summon);
  const hit = s?.def.hero || s?.def.summon ? winterHit(zi, dmg, s.def.summon) : dmg;
  const kill = zDamage(zi, hit, atk, crit, false, false, side, pierce, tower);
  if (!s) {
    return;
  }
  if (!s.def.hero) {
    if (kill) {
      s.kills++;
      rankPromote(s);
    }
    return;
  }
  if (kill) heroKill(zi);
  heroSteal(dmg * BLAME.share);
  heroShotLanded(zi, crit, dmg);
}

function splashAt(i: number, x: number, z: number, splash: number): void {
  const pot = explode(i, x, z, splash);
  EV.emit(E.splash, x, 0, z, splash, isFrostShot(i) ? SPLASH_KIND.frost : pot ? SPLASH_KIND.oil : SPLASH_KIND.stone);
  noiseAt(x, z, ZOMBIE.noiseImpact * shotNoise(P.f[i]));
}
