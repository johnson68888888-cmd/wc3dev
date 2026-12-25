// A bounded slice of candidate sites. Only derived terrain features survive a think; phase lives in the save.

import { DIRS4 } from '@wc3dev/rts/sim';
import { BLD, type Footprint, footprint } from '../buildings/buildings.ts';
import { sawPreview } from '../buildings/sawmill.ts';
import { buildCheck, SHORE_REACH, wide } from '../buildings/tech.ts';
import { CITY as C } from '../data/ai.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { DISTRICT as E } from '../data/district.ts';
import { oriented } from '../data/footprint.ts';
import { MAX_MAP_EDGE, RELIEF } from '../data/map.ts';
import { HUMAN, holds } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { fDist } from '../world/flow.ts';
import {
  CELL,
  cellIdx,
  cellX,
  cellZ,
  gBld,
  gBlock,
  gHeight,
  gLevel,
  gWide,
  inMap,
  LAYOUT,
  N,
  terrData,
} from '../world/grid.ts';
import { explored, inSight, visionVer } from '../world/vision.ts';
import { blocksKeep, plotPoint, plotScore, reservedBattery } from './castle-plots.ts';
import { playerDeputy } from './control-state.ts';
import { keepsRoutes } from './deputy-routes.ts';
import { sideOf } from './horde-sense.ts';
import { hordeFull } from './horde-state.ts';
import { OWN } from './own-view.ts';
import { touchedCells } from './touch.ts';

const SIZE = MAX_MAP_EDGE ** 2;
const stamp = new Uint32Array(SIZE);
const terrain = new Float32Array(SIZE);
let epoch = 0;
let map = -1;
let ver = -1;
let terr = -1;
let vision = -1;
let hx = 0;
let hz = 0;
const known = (c: number): boolean => explored(cellX(c), cellZ(c));

/** Scores only scouted ground. A wide spine flanked by narrow cells or at the head of a ramp is a choke. */
function ground(c: number): number {
  if (stamp[c] === epoch) return terrain[c];
  stamp[c] = epoch;
  const east = Math.abs(cellX(c) - hx) >= Math.abs(cellZ(c) - hz);
  const step = east ? N : 1;
  let value = gLevel[c] * C.height;
  if (gWide[c]) value += C.choke;
  for (let s = -1; s <= 1; s += 2) {
    const flank = c + s * C.probe * step;
    if (known(flank) && !gWide[flank]) value += C.choke;
    const ahead = c + s * C.probe * (east ? 1 : N);
    if (known(ahead) && gBlock[ahead] === CELL.free && gHeight[ahead] !== gLevel[ahead] * RELIEF.step) value += C.ramp;
  }
  terrain[c] = value;
  return value;
}

const coverage = new Int32Array(4);
const points = Array.from({ length: C.slice }, () => footprint(BDEF.barracks, 0, 0));
const score = new Float64Array(C.slice);
let used = 0;
export function beginSites(): void {
  if (
    map !== LAYOUT.mapVer ||
    ver !== LAYOUT.ver ||
    terr !== LAYOUT.terrVer ||
    vision !== visionVer ||
    hx !== OWN.homeX ||
    hz !== OWN.homeZ
  ) {
    map = LAYOUT.mapVer;
    ver = LAYOUT.ver;
    terr = LAYOUT.terrVer;
    vision = visionVer;
    hx = OWN.homeX;
    hz = OWN.homeZ;
    epoch++;
  }
  used = 0;
  coverage.fill(0);
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || b.f !== HUMAN || !b.st.range) continue;
    const dx = b.x - hx;
    const dz = b.z - hz;
    coverage[Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? 0 : 1) : dz >= 0 ? 2 : 3]++;
  }
}

export function planAt(x: number, z: number, w = 0): number {
  const plans = playerDeputy().plans;
  for (let i = 0; i < plans.length; i++) {
    const p = plans[i];
    const r = (w + BDEF[p.key].w) / 2;
    if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) return i;
  }
  return -1;
}

/** Every cell is in sight; for a `wide` machine, which clears its own ground, woods and scouted ground will do. */
export function visibleSite(fp: Footprint, wide = false): boolean {
  for (let i = 0; i < fp.cells.length; i++) {
    const c = fp.cells[i];
    if (c < 0 || !(inSight(cellX(c), cellZ(c)) || (wide && (gBlock[c] === CELL.tree || known(c))))) return false;
  }
  return true;
}

/** Closest explored water, measured from the footprint. Never guess the shore behind the fog. */
function coast(fp: Footprint, w: number): number {
  let best = 0;
  for (let z = -SHORE_REACH; z < w + SHORE_REACH; z++)
    for (let x = -SHORE_REACH; x < w + SHORE_REACH; x++) {
      const c = (fp.iz0 + z) * N + fp.ix0 + x;
      if (!inMap(fp.ix0 + x, fp.iz0 + z) || !known(c) || gBlock[c] !== CELL.water) continue;
      best = Math.max(best, SHORE_REACH + 1 - Math.max(-x, -z, x - w + 1, z - w + 1));
    }
  return best;
}

function civilScore(def: BuildingDef, dx: number, dz: number): number {
  return BDEF.cc.terr * 2 - dx - dz + (playerDeputy().army && plansCrossfire() ? plotScore(def, dx, dz) : 0);
}
function residentialScore(fp: Footprint, dx: number, dz: number): number {
  const a = playerDeputy().army;
  if (!a) return 0;
  const side = sideOf(fp.cx, fp.cz);
  const sector = a.sides[side];
  const radius = Math.max(dx, dz);
  if (radius > C.outer && (!sector.fire || sector.pressure || a.breach >= 0)) return -1;
  for (const s of a.sides) if (s.pressure && (fp.cx - s.x) ** 2 + (fp.cz - s.z) ** 2 < E.danger ** 2) return -1;
  if (sector.pressure && sector.distance < (radius + E.safeMargin) ** 2) return -1;
  const covered = sector.fire ? C.coverage : 0;
  const threatened = sector.pressure || playerDeputy().sides & (1 << side);
  return BDEF.cc.terr * 2 - radius - Math.min(dx, dz) / 2 + covered - (threatened ? C.attack : 0);
}

function siteScore(def: BuildingDef, fp: Footprint, side: number): number {
  const c = cellIdx(fp.cx, fp.cz);
  if (!holds(terrData, c, HUMAN)) return -1;
  if (def.water) return coast(fp, def.w);
  if (def.key === 'saw') {
    const trees = sawPreview(fp.cx, fp.cz, -1, known);
    return trees < BLD_RULES.treesPerWood ? 0 : trees;
  }
  const dx = Math.abs(fp.cx - hx);
  const dz = Math.abs(fp.cz - hz);
  if (def.key === 'house' && playerDeputy().army) return residentialScore(fp, dx, dz);
  if (!def.range && !def.wall) return civilScore(def, dx, dz);
  const outward = side < 2 ? DIRS4[side][0] : DIRS4[side][1] * N;
  const slope = known(c + outward) && fDist[c + outward] > fDist[c] ? C.gradient : 0;
  const threat = playerDeputy().sides & (1 << side) ? C.attack : 0;
  const base = C.coverage / (1 + coverage[side]) + ground(c) + slope + threat;
  return defenseScore(def, fp, side, c, dx, dz, base);
}
function defenseScore(def: BuildingDef, fp: Footprint, side: number, c: number, dx: number, dz: number, base: number) {
  if (def.wall) {
    const across = side < 2 ? N : 1;
    const offset = side < 2 ? fp.cz - Math.floor(hz) - 0.5 : fp.cx - Math.floor(hx) - 0.5;
    const reach = Math.abs(offset);
    const opposite = BLD[gBld[c - 2 * offset * across]];
    if (reach === 2 && opposite?.f === HUMAN && opposite.def.wall) return base + 2 * C.joinWing;
    const neighbor = BLD[gBld[c + (side < 2 ? Math.sign(hz - fp.cz) : Math.sign(hx - fp.cx)) * across]];
    const joins = neighbor?.f === HUMAN && neighbor.def.wall;
    return base + (joins ? C.joinWing : 0) + coverage[side] * C.choke - reach;
  }
  return plansCrossfire() ? towerScore(side, dx, dz, base) : base;
}
function towerScore(side: number, dx: number, dz: number, base: number) {
  const depth = side < 2 ? dx : dz;
  const flank = side < 2 ? dz : dx;
  return (
    base + (Math.abs(depth - (C.front - C.gateSetback)) <= 1 && Math.abs(flank - C.gateFlank) <= 1 ? C.crossfire : 0)
  );
}

/** Keep automatic sites away from the player's own fallen locations and pending blueprints. */
function reserved(def: BuildingDef, fp: Footprint): boolean {
  if (planAt(fp.cx, fp.cz, def.w) >= 0 || touchedCells(HUMAN, fp.cells)) return true;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.alive || b.f !== HUMAN) continue;
    if (
      b.ai &&
      def.key === 'house' &&
      G.time - b.hitT < E.cool &&
      Math.abs(b.x - fp.cx) < def.w &&
      Math.abs(b.z - fp.cz) < def.w
    )
      return true;
    if (b.ai) continue;
    if (b.x === fp.cx && b.z === fp.cz && b.def.key === def.key) return true;
  }
  return false;
}

/** Current site verdict for both the deputy and the queue tooltip. */
export function siteBlock(def: BuildingDef, fp: Footprint): string {
  if (!visibleSite(fp, wide(def))) return why('noSight');
  return buildCheck(HUMAN, def, fp) || (keepsRoutes(def, fp) ? '' : why('noRoute'));
}

/** One slice slot per evaluation, including a rebuild or a queued plan. */
export function fixedSite(def: BuildingDef, x: number, z: number, plan = false): boolean {
  if (used >= C.slice) return false;
  const fp = footprint(def, x, z, points[used++]);
  return (plan ? !touchedCells(HUMAN, fp.cells) : !reserved(def, fp)) && !siteBlock(def, fp);
}

function onCurtain(fp: Footprint, def: BuildingDef, sweep: boolean) {
  if (!plansCrossfire() || def.wall || def.water || def.key === 'saw') return false;
  const { w, trains } = def;
  const radius = Math.max(Math.abs(fp.cx - hx), Math.abs(fp.cz - hz));
  // Flat ground has room to keep a service lane. On broken ground allow the barracks detour.
  const straight = G.map.relief === 'flat' && !!playerDeputy().army;
  if (blocksKeep(def, fp.cx - hx, fp.cz - hz, straight)) return true;
  if (trains && sweep && !straight) return false;
  if (
    playerDeputy().army &&
    !def.range &&
    (!sweep || (def.key === 'house' && !coverage[sideOf(fp.cx, fp.cz)])) &&
    reservedBattery(radius, Math.min(Math.abs(fp.cx - hx), Math.abs(fp.cz - hz)), w)
  )
    return true;
  if (Math.abs(radius - C.front) < w / 2) return true;
  return !trains && (def.key !== 'house' || !!playerDeputy().army) && Math.abs(radius - C.outer) < w / 2;
}
// Autonomous cities facing a colony cover their gates. Other searches retain all rings.
const plansCrossfire = () => playerDeputy().level >= 3 && hordeFull();
function sample(def: BuildingDef, i: number, phase: number, sweep: boolean, opening: boolean) {
  const side = i % 4;
  const { x, z } = plotPoint(hx, hz, plansCrossfire(), def, i, phase, sweep, opening);
  const fp = footprint(def, x, z, points[used]);
  score[used] = 0;
  if (onCurtain(fp, def, sweep) || !visibleSite(fp) || reserved(def, fp) || buildCheck(HUMAN, def, fp, true)) return;
  score[used] = siteScore(def, fp, side);
}

/** Best remaining legal site in the slice, checking connectivity in score order. */
export function bestSite(
  key: BuildingKey,
  count: number,
  phase: number,
  sweep = false,
  minTrees = 0,
): Footprint | null {
  const def: BuildingDef = BDEF[key];
  const start = used;
  const stop = Math.min(C.slice, start + count);
  for (; used < stop; used++) sample(def, used - start, phase, sweep, minTrees > 0);
  while (true) {
    let best = -1;
    for (let i = start; i < used; i++)
      if (score[i] > 0 && score[i] >= minTrees && (best < 0 || score[i] > score[best])) best = i;
    if (best < 0) return null;
    if (keepsRoutes(def, points[best])) return points[best];
    score[best] = 0;
  }
}

// Close a complete pair of wall shoulders with a friendly gate, keeping the three-cell sally lane usable.
export function defendedGate(): { x: number; z: number; vertical: boolean } | undefined {
  for (const [dx, dz] of DIRS4) {
    const x = hx + dx * C.front;
    const z = hz + dz * C.front;
    const vertical = dx !== 0;
    const def = oriented('gate', vertical);
    const fp = footprint(def, x, z);
    const c = cellIdx(fp.cx, fp.cz);
    const step = vertical ? N : 1;
    if (!visibleSite(fp) || reserved(def, fp) || buildCheck(HUMAN, def, fp)) continue;
    if (
      ![-2, 2].every((j) => {
        const b = BLD[gBld[c + j * step]];
        return b?.f === HUMAN && b.def.wall && b.alive;
      })
    )
      continue;
    return { x: fp.cx, z: fp.cz, vertical };
  }
  return undefined;
}
