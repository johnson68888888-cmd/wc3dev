// Click, double-click and box selection: which soldier, zombie, building or item on the ground is under a screen point
// or in a rectangle.

import { V3 } from '@wc3dev/procgeo';
import { lootShown } from '../app/prefs.ts';
import { ackZombie } from '../audio/horde-voice.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { hostType } from '../data/legion.ts';
import { isGiant, statsOf } from '../data/lords.ts';
import { LOOT_VIEW } from '../data/view.ts';
import { ZT } from '../data/zombies.ts';
import { refresh } from '../hud/state.ts';
import { groundAt, toScreen } from '../render/camera.ts';
import { HUMAN, isEnemy } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';
import { ackSelected } from '../units/unit-ack.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { CELL, cellIdx, gBld, gBlock } from '../world/grid.ts';
import { zInSight } from '../world/vision.ts';
import { MAX_RAD, Z, ZSTATE, zGather, zHits, zRowOf } from '../zombies/zombies.ts';
import {
  boxSelect,
  clickClears,
  clickOne,
  dropPickRatio,
  inRect,
  pickRatio,
  type Rect,
  soldierPickD2,
  zombieAimY,
  zombiePickR,
} from './picking-logic.ts';
import { sel, selClear } from './selection.ts';

const _p = new V3();
/** Hover search margin, m, for the height at which a zombie is aimed (its chest draws above its ground point). */
const HOVER_AIM_M = 2;

export function selectNone(): void {
  selClear();
  refresh();
}

/** Project the vertical body, keeping a small click target even at the highest camera. */
function giantRatio(wx: number, wz: number, height: number, x: number, y: number): number {
  const [bx, by, bz] = toScreen(wx, height * 0.2, wz);
  const [tx, ty, tz] = toScreen(wx, height * 0.82, wz);
  if (bz > 1 && tz > 1) return Number.POSITIVE_INFINITY;
  const dx = tx - bx;
  const dy = ty - by;
  const span = dx * dx + dy * dy;
  const p = Math.max(0, Math.min(1, ((x - bx) * dx + (y - by) * dy) / Math.max(span, 1)));
  return pickRatio(bx + p * dx, by + p * dy, x, y, Math.max(Math.sqrt(soldierPickD2()), Math.sqrt(span) * 0.37));
}

/** Live soldier drawn nearest to screen point (x, y), within `PLACE_VIEW.pickPx`. */
export function soldierAt(x: number, y: number): Soldier | null {
  let best: Soldier | null = null;
  let bd = soldierPickD2();
  for (const s of SOL) {
    if (!s.alive || s.f !== HUMAN) continue;
    const [sx, sy, sz] = toScreen(s.x, 1, s.z);
    const d =
      s.def.guest || isGiant(s.def.key)
        ? giantRatio(s.x, s.z, s.def.sc, x, y) * soldierPickD2()
        : (sx - x) ** 2 + (sy - y) ** 2;
    if (sz <= 1 && d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Pick ratio (1 = at the edge) of zombie row i for a click at screen point (x, y); infinite when dying, out of sight
 *  (fog of war) or behind the camera. */
function zombieRatio(i: number, x: number, y: number): number {
  if (Z.state[i] === ZSTATE.dying || !zInSight(i)) return Number.POSITIVE_INFINITY;
  const unit = hostType(Z.host[i]);
  if (unit) return giantRatio(Z.x[i], Z.z[i], unit.height, x, y);
  const lord = statsOf(Z.rank[i]);
  if (lord) return giantRatio(Z.x[i], Z.z[i], lord.sc, x, y);
  const T = ZT[Z.type[i]];
  const [sx, sy, sz] = toScreen(Z.x[i], zombieAimY(T.hitY, Z.sc[i]), Z.z[i]);
  return sz > 1 ? Number.POSITIVE_INFINITY : pickRatio(sx, sy, x, y, zombiePickR(T.rad));
}

/** Large guards have extra click padding in open ground. Don't let that padding steal clicks on a visible
 * enemy building. Direct hits, legion bodies and field bosses keep their usual priority. */
function guardPick(i: number, ratio: number, x: number, y: number, ground?: typeof _p): number {
  if (i < 0 || hostType(Z.host[i]) || statsOf(Z.rank[i])) return i;
  if (ratio * zombiePickR(ZT[Z.type[i]].rad) ** 2 <= soldierPickD2()) return i;
  const p = ground ?? groundAt(x, y, _p);
  const c = p ? cellIdx(p.x, p.z) : -1;
  const b = c >= 0 ? BLD[gBld[c]] : undefined;
  return b?.alive && isEnemy(HUMAN, b.f) && inspectable(b) ? -1 : i;
}

/** Living zombie drawn nearest to screen point (x, y), bigger bodies picked from further away; -1 if none. */
export function zombieAt(x: number, y: number): number {
  let best = -1;
  let bd = 1;
  for (let i = 0; i < Z.n; i++) {
    const d = zombieRatio(i, x, y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return guardPick(best, bd, x, y);
}

/** Row of the field boss under (x, y), or -1: far bigger than the crowd, his back is metres from where he stands. */
function lordHover(x: number, y: number): number {
  let bd = 1;
  let best = -1;
  for (const lord of [G.furnace && G.furnace.ally < 0 ? G.furnace.wild : -1, G.stag?.wild ?? -1]) {
    const row = lord < 0 ? -1 : zRowOf(lord, -1);
    const d = row < 0 ? 1 : zombieRatio(row, x, y);
    if (d >= bd) continue;
    bd = d;
    best = row;
  }
  return best;
}

const _q = new V3();
/** zombieAt for per-frame hover: only the zombies the spatial hash finds around the ground point under (x, y) are
 *  projected, not all of them; falls back to zombieAt near the horizon. */
export function zombieHover(x: number, y: number): number {
  const reach = zombiePickR(MAX_RAD);
  if (!groundAt(x, y, _p)) return -1;
  const gx = _p.x;
  const gz = _p.z;
  if (!groundAt(x + reach, y, _q)) return zombieAt(x, y);
  let r = Math.hypot(_q.x - gx, _q.z - gz);
  if (!groundAt(x, y + reach, _q)) return zombieAt(x, y);
  r = Math.max(r, Math.hypot(_q.x - gx, _q.z - gz)) + HOVER_AIM_M;
  const n = zGather(gx, gz, r);
  const hits = zHits();
  let best = lordHover(x, y);
  let bd = best < 0 ? 1 : zombieRatio(best, x, y);
  for (let k = 0; k < n; k++) {
    const d = zombieRatio(hits[k], x, y);
    if (d < bd) {
      bd = d;
      best = hits[k];
    }
  }
  return guardPick(best, bd, x, y, _p);
}

/** Index in G.loot.drops of the drawn item whose gem is nearest to screen point (x, y), within its pick radius; -1 if
 *  none. */
export function dropAt(x: number, y: number): number {
  const drops = G.loot.drops;
  let best = -1;
  let bd = 1;
  for (let k = 0; k < drops.length && k < LOOT_VIEW.max; k++) {
    const d = drops[k];
    if (!lootShown(d.gear.q)) continue;
    const [sx, sy, sz] = toScreen(d.x, LOOT_VIEW.gemY, d.z);
    const r = dropPickRatio(sx, sy, sz, x, y);
    if (r < bd) {
      bd = r;
      best = k;
    }
  }
  return best;
}

/** Building on the ground under screen point (x, y). */
export function buildingAt(x: number, y: number): Building | null {
  const c = groundAt(x, y, _p) ? cellIdx(_p.x, _p.z) : -1;
  const b = c >= 0 && gBlock[c] === CELL.building ? BLD[gBld[c]] : undefined;
  if (b?.alive && inspectable(b)) return b;
  // A tall enemy's roof can project well beyond its ground cells. Match clicks to the hover target.
  for (const foe of BLD) {
    if (foe.alive && inspectable(foe) && isEnemy(HUMAN, foe.f) && buildingScreenHit(foe, x, y)) return foe;
  }
  return null;
}

function buildingScreenHit(b: Building, x: number, y: number): boolean {
  const hw = b.def.w / 2;
  const hz = (b.def.depth ?? b.def.w) / 2;
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  let visible = false;
  for (let c = 0; c < 8; c++) {
    const [px, py, pz] = toScreen(b.x + (c & 1 ? hw : -hw), c & 4 ? b.def.h : 0, b.z + (c & 2 ? hz : -hz));
    visible = visible || pz <= 1;
    x0 = Math.min(x0, px);
    x1 = Math.max(x1, px);
    y0 = Math.min(y0, py);
    y1 = Math.max(y1, py);
  }
  return visible && x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

/** True when screen point (x, y) rests anywhere on a finished 3D shop building (footprint, walls or roof). */
export function shopAt(x: number, y: number): boolean {
  const hit = buildingAt(x, y);
  if (hit?.def.shop && hit.done) return true;
  return BLD.some((b) => b.alive && b.done && b.def.shop && buildingScreenHit(b, x, y));
}

const SCREEN = (): Rect => [0, 0, innerWidth, innerHeight];

/** World point (x, z) is drawn inside the screen rectangle (and in front of the camera). */
function onScreen(x: number, z: number, r: Rect): boolean {
  const [sx, sy, sz] = toScreen(x, 1, z);
  return inRect(sx, sy, sz, r);
}

const soldiersIn = (r: Rect, like: Soldier | null): Soldier[] =>
  SOL.filter((s) => s.alive && s.f === HUMAN && (!like || s.def === like.def) && onScreen(s.x, s.z, r));
const buildingsIn = (r: Rect, like: Building | null): Building[] =>
  BLD.filter(
    (b) =>
      b.alive &&
      (like ? b.f === like.f && b.def === like.def && inspectable(b) : b.f === HUMAN) &&
      onScreen(b.x, b.z, r),
  );

/** Selects the soldier nearest to screen point (x, y), else the zombie there, else the building; `add` toggles the
 *  soldier or building into the selection. A double click (`taps` 2) selects every one of that kind on screen. */
export function clickSelect(x: number, y: number, add: boolean, taps = 1): void {
  const s = soldierAt(x, y);
  if (s) {
    clickOne(sel.units, s, add, taps, !!sel.z, selClear, () => soldiersIn(SCREEN(), s));
    if (sel.units.has(s)) ackSelected('select');
    return;
  }
  const zi = zombieAt(x, y);
  const b = zi < 0 ? buildingAt(x, y) : null;
  if (b) clickOne(sel.bs, b, add, taps, !!sel.z, selClear, () => buildingsIn(SCREEN(), b));
  else if (clickClears(add, zi >= 0)) selClear();
  if (zi >= 0) {
    sel.z = { id: Z.id[zi] as ZombieId, row: zi };
    ackZombie(zi);
  }
}

/** Box select: the soldiers drawn inside the rectangle, or the buildings when it holds no soldier (WC3 order);
 *  added to the selection with `add` when they are the same sort. */
export function selectInRect(x0: number, y0: number, x1: number, y1: number, add: boolean): void {
  const r: Rect = [x0, y0, x1, y1];
  boxSelect(sel, soldiersIn(r, null), () => buildingsIn(r, null), add, selClear);
  if (!add && sel.units.size) ackSelected('select');
}
