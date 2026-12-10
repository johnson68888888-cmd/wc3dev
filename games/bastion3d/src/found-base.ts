// Player-chosen and default base founding: clears trees around the CC, spawns rangers, camps, runes & sleepers.
import { each4, eachDiscCell } from '@wc3dev/rts/sim';
import { BLD, footprint, placeBuilding } from './buildings.ts';
import { placeCamps } from './camps.ts';
import { BDEF } from './data/buildings.ts';
import { START_RANGER_Z } from './data/game.ts';
import { RUNE_RULE } from './data/runes.ts';
import { computeFlow, fDist, flowGridEdited } from './flow.ts';
import { G } from './game-state.ts';
import {
  blockedAt,
  CAMP,
  CELL,
  cellIdx,
  cellX,
  cellZ,
  FLOW,
  fellTree,
  gBlock,
  gLevel,
  gWide,
  HALF,
  LAYOUT,
  N,
  NN,
} from './grid.ts';
import { spawnWildRunes } from './runes.ts';
import { foundBaseCheck } from './tech.ts';
import { territoryUpdate } from './territory.ts';
import { uSpawn } from './units.ts';
import { visionReset, visionUpdate } from './vision.ts';
import { spawnDormant } from './waves.ts';

const FOUND_CLEAR_R = 9;

/** Finds a free cell on the square ring at distance `rad` around (cx, cz), or null. */
function freeOnRing(cx: number, cz: number, rad: number): [number, number] | null {
  for (let dz = -rad; dz <= rad; dz++) {
    for (let dx = -rad; dx <= rad; dx++) {
      if (Math.abs(dx) !== rad && Math.abs(dz) !== rad) continue;
      if (!blockedAt(cx + dx, cz + dz)) return [cx + dx, cz + dz];
    }
  }
  return null;
}

/** Finds a free walkable world spot near (tx, tz) for a starting ranger (falls back around CAMP near cliffs/sea). */
function safeRangerSpot(tx: number, tz: number, cx: number, cz: number): [number, number] {
  if (!blockedAt(tx, tz)) return [tx, tz];
  for (let rad = 3; rad <= 10; rad++) {
    const hit = freeOnRing(cx, cz, rad);
    if (hit) return hit;
  }
  return [tx, tz];
}

/**
 * If trees still seal the newly founded courtyard off from the map's wide network, cuts a 3-cell trail through them.
 */
function connectToWide(cx: number, cz: number): void {
  for (let c = 0; c < NN; c++) if (gWide[c] && fDist[c] < Number.POSITIVE_INFINITY) return;
  const start = cellIdx(cx, cz);
  if (start < 0) return;
  const from = new Int32Array(NN).fill(-2);
  const q = new Int32Array(2 * NN + 2);
  let head = NN;
  let tail = NN;
  from[start] = -1;
  q[tail++] = start;
  let goal = -1;
  while (head < tail && goal < 0) {
    const at = q[head++];
    if (gWide[at]) {
      goal = at;
      break;
    }
    each4(N, at, (o) => {
      const b = gBlock[o];
      if (from[o] !== -2 || b === CELL.water || b === CELL.cliff) return;
      from[o] = at;
      if (b === CELL.tree) q[tail++] = o;
      else q[--head] = o;
    });
  }
  for (let c = goal; c >= 0; c = from[c]) {
    if (gBlock[c] === CELL.tree) fellTree(c, 0, false, false);
    each4(N, c, (o) => {
      if (gBlock[o] === CELL.tree) fellTree(o, 0, false, false);
    });
  }
  if (goal >= 0) {
    flowGridEdited();
    computeFlow();
  }
}

/** Picks a strong valid base location for the quick-found button (prefers a flat highland plateau when available). */
export function findRecommendedBase(): [number, number] {
  let best: [number, number] | null = null;
  let bestScore = -1e9;
  const step = Math.max(4, Math.floor(N / 32));
  for (let iz = 14; iz < N - 14; iz += step) {
    for (let ix = 14; ix < N - 14; ix += step) {
      const c = iz * N + ix;
      const x = Math.round(cellX(c));
      const z = Math.round(cellZ(c));
      if (foundBaseCheck(x, z)) continue;
      const score = gLevel[c] * 60 - Math.abs(Math.hypot(x, z) - HALF * 0.25);
      if (score > bestScore) {
        bestScore = score;
        best = [x, z];
      }
    }
  }
  return best ?? (!foundBaseCheck(CAMP.x, CAMP.z) ? [CAMP.x, CAMP.z] : [0, 0]);
}

/** Places the command centre at (x, z), spawns rangers, camps, wild runes and sleepers, and enables fog/waves. */
export function foundBaseAt(x: number, z: number, clearTrees = true): void {
  const fp = footprint(BDEF.cc, x, z);
  if (clearTrees) {
    eachDiscCell(N, Math.floor(fp.cx + HALF), Math.floor(fp.cz + HALF), FOUND_CLEAR_R, (c) => {
      if (gBlock[c] === CELL.tree) {
        const yaw = Math.atan2(cellZ(c) - fp.cz, cellX(c) - fp.cx);
        fellTree(c, yaw, false, false);
      }
    });
    CAMP.x = Math.round(x);
    CAMP.z = Math.round(z);
  }
  G.campX = CAMP.x;
  G.campZ = CAMP.z;
  G.founded = true;
  placeBuilding('cc', fp.cx, fp.cz, true);
  territoryUpdate(BLD);
  LAYOUT.wallVer++;
  const rangers = G.rules.startRangers;
  const cols = Math.min(rangers, 4);
  for (let k = 0; k < rangers; k++) {
    const rx = CAMP.x + (k % 4) - (cols - 1) / 2;
    const rz = CAMP.z + START_RANGER_Z + Math.floor(k / 4);
    const [sx, sz] = clearTrees ? safeRangerSpot(rx, rz, CAMP.x, CAMP.z) : [rx, rz];
    uSpawn('ranger', sx, sz);
  }
  if (clearTrees) flowGridEdited();
  computeFlow();
  if (clearTrees) connectToWide(CAMP.x, CAMP.z);
  FLOW.last = 0;
  FLOW.soft = false;
  FLOW.softT = 0;
  placeCamps();
  spawnWildRunes(RUNE_RULE.startCount);
  spawnDormant(G.diff);
  const mul = G.rules.incomeMul;
  const g0 = BDEF.cc.ig ?? 0;
  const w0 = BDEF.cc.iw ?? 0;
  G.incG = mul === 1 ? g0 : Math.round(g0 * mul);
  G.incW = mul === 1 ? w0 : Math.round(w0 * mul);
  G.popCap = BDEF.cc.pop ?? 0;
  G.dirtyEco = false;
  visionReset();
  visionUpdate();
}
