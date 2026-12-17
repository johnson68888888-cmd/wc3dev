// A bounded slice of candidate sites. Only derived terrain features survive a think; phase lives in the save.
import { DIRS4 } from '@wc3dev/rts/sim';
import { BLD, type Footprint, footprint } from '../buildings/buildings.ts';
import { sawPreview } from '../buildings/sawmill.ts';
import { buildCheck, SHORE_REACH } from '../buildings/tech.ts';
import { CITY as C } from '../data/ai.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { MAP_SIZES, RELIEF } from '../data/map.ts';
import { HUMAN, holds } from '../sim/faction.ts';
import { why } from '../sim/reason.ts';
import { fDist } from '../world/flow.ts';
import {
  CELL,
  cellIdx,
  cellX,
  cellZ,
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
import { playerDeputy } from './control-state.ts';
import { keepsRoutes } from './deputy-routes.ts';
import { OWN } from './own-view.ts';
import { touchedCells } from './touch.ts';

const SIZE = MAP_SIZES.giant ** 2;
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

export function visibleSite(fp: Footprint): boolean {
  for (let i = 0; i < fp.cells.length; i++) {
    const c = fp.cells[i];
    if (c < 0 || !inSight(cellX(c), cellZ(c))) return false;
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
  if (!def.range && !def.wall) return BDEF.cc.terr * 2 - dx - dz;
  const outward = side < 2 ? DIRS4[side][0] : DIRS4[side][1] * N;
  const slope = known(c + outward) && fDist[c + outward] > fDist[c] ? C.gradient : 0;
  const threat = playerDeputy().sides & (1 << side) ? C.attack : 0;
  return C.coverage / (1 + coverage[side]) + ground(c) + slope + threat;
}

/** Keep automatic sites away from the player's own fallen locations and pending blueprints. */
function reserved(def: BuildingDef, fp: Footprint): boolean {
  if (planAt(fp.cx, fp.cz, def.w) >= 0 || touchedCells(HUMAN, fp.cells)) return true;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.alive || b.ai || b.f !== HUMAN) continue;
    if (b.x === fp.cx && b.z === fp.cz && b.def.key === def.key) return true;
  }
  return false;
}

/** Current site verdict for both the deputy and the queue tooltip. */
export function siteBlock(def: BuildingDef, fp: Footprint): string {
  if (!visibleSite(fp)) return why('noSight');
  return buildCheck(HUMAN, def, fp) || (keepsRoutes(def, fp) ? '' : why('noRoute'));
}

/** One slice slot per evaluation, including a rebuild or a queued plan. */
export function fixedSite(def: BuildingDef, x: number, z: number, plan = false): boolean {
  if (used >= C.slice) return false;
  const fp = footprint(def, x, z, points[used++]);
  return (plan ? !touchedCells(HUMAN, fp.cells) : !reserved(def, fp)) && !siteBlock(def, fp);
}

const firstRing = C.economyRing[0];
const ringCount = C.economyRing[C.economyRing.length - 1] - firstRing + 1;

function rings(def: BuildingDef, opening: boolean): readonly number[] {
  if (def.range) return C.towerRing;
  if (opening) return C.millRing;
  return def.water || def.key === 'saw' ? C.resourceRing : C.economyRing;
}

function sample(def: BuildingDef, i: number, phase: number, sweep: boolean, opening: boolean): void {
  const side = i % 4;
  const pair = (i >> 2) % 2 === 0 ? 1 : -1;
  const group = Math.floor(i / C.sector);
  const ring = rings(def, opening);
  const d = sweep
    ? firstRing + ((phase + group) % ringCount)
    : def.wall
      ? C.front
      : ring[(phase + group) % ring.length];
  const k = Math.floor(phase / ring.length) + group;
  const lateral = def.wall ? Math.ceil(C.gap / 2) + ((group + phase) % C.wallLength) : C.offsets[k % C.offsets.length];
  const along =
    (opening
      ? (C.offsets[0] + Math.floor(phase / ring.length) * C.millStride + group * C.millSpread) % d
      : sweep
        ? (Math.floor(phase / ringCount) + group) % d
        : Math.min(lateral, d - 1)) * pair;
  const dir = DIRS4[side];
  const x = hx + dir[0] * d + dir[1] * along;
  const z = hz + dir[1] * d - dir[0] * along;
  const fp = footprint(def, x, z, points[used]);
  score[used] = 0;
  if (!visibleSite(fp) || reserved(def, fp) || buildCheck(HUMAN, def, fp, true)) return;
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
