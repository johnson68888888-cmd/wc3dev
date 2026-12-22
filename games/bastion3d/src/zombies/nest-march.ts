// Door groups stand together, intercept attackers, then approach the city from the commander's chosen side.
import { DIRS4, each4 } from '@wc3dev/rts/sim';
import { planRow } from '../ai/horde-plan.ts';
import { horde } from '../ai/horde-state.ts';
import { BLD } from '../buildings/buildings.ts';
import { battleFront } from '../data/fronts.ts';
import { TROOPS as T } from '../data/horde-buildings.ts';
import { G } from '../sim/game-state.ts';
import { nearestFree } from '../world/flow.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gGate, LAYOUT, MAP, N, NN } from '../world/grid.ts';
import { campIntruder } from './guard.ts';
import { Z } from './zombies.ts';

// A reverse flood per active side, shared by all waves. Stay outside the city until the flank is reached.
const routes = DIRS4.map(() => ({ ver: -1, next: new Int32Array(0), goal: -1 }));
let queue = new Int32Array(0);
let next = new Int32Array(0);
let head = 0;
let tail = 0;
function visit(c: number): void {
  if (next[c] !== -1 || (gBlock[c] !== CELL.free && gGate[c] !== 2)) return;
  if ((cellX(c) - CAMP.x) ** 2 + (cellZ(c) - CAMP.z) ** 2 < T.avoid ** 2) return;
  next[c] = queue[head];
  queue[tail++] = c;
}

/** Size the derived buffers once when preparing the wave. A load invalidates every route. */
export function prepareMarch(): void {
  if (!horde()?.full) return;
  if (queue.length !== NN) queue = new Int32Array(NN);
  for (const route of routes) {
    if (route.next.length !== NN) route.next = new Int32Array(NN);
    route.ver = -1;
  }
}

function refresh(side: number): void {
  const r = routes[side];
  const dir = DIRS4[side];
  const x = CAMP.x + dir[0] * T.flank;
  const z = CAMP.z + dir[1] * T.flank;
  r.ver = LAYOUT.ver;
  const c = cellIdx(x, z);
  r.goal = c < 0 ? -1 : nearestFree(c);
  next = r.next;
  next.fill(-1);
  if (r.goal < 0) return;
  next[r.goal] = r.goal;
  queue[0] = r.goal;
  tail = 1;
  for (head = 0; head < tail; head++) each4(N, queue[head], visit);
}

function approach(i: number, side: number, st: Float64Array): boolean {
  const r = routes[side];
  if (r.ver !== LAYOUT.ver) refresh(side);
  const x = Z.x[i];
  const z = Z.z[i];
  const from = cellIdx(x, z);
  if (from < 0 || r.next[from] < 0 || (x - cellX(r.goal)) ** 2 + (z - cellZ(r.goal)) ** 2 <= T.approach ** 2) {
    Z.sq[i] = 0;
    return false;
  }
  const hop = r.next[from];
  const dx = cellX(hop) - x;
  const dz = cellZ(hop) - z;
  const d = Math.hypot(dx, dz);
  st[0] = dx / d;
  st[1] = dz / d;
  return true;
}

function directMarch(defending: boolean): boolean {
  return !defending && (!!battleFront(MAP)?.pass || !!planRow().allIn);
}
/** True if the group supplies this step's steering. Otherwise use ordinary chase or siege. */
export function marchNest(i: number, st: Float64Array): boolean {
  const s = horde()?.sq[Z.sq[i] - 1];
  if (!s || s.nest === undefined) return false;
  const b = BLD[s.nest];
  const defending = b.alive && G.time - b.hitT < T.defendT;
  if (defending && (Z.x[i] - b.x) ** 2 + (Z.z[i] - b.z) ** 2 < T.defendR ** 2) {
    Z.tgt[i] = campIntruder(i, b, T.defendR);
    if (Z.tgt[i] >= 0) return false;
  }
  // Once the horde goes all in (the King is down) a group no nest needs takes the short way: no flank march.
  // A single pass has no alternative flank. Released reinforcements share the same siege field and march pace.
  const late = directMarch(defending);
  if (!s.hold && s.t >= 0 && (late || G.time - s.t > T.march)) {
    Z.sq[i] = 0;
    return false;
  }
  if (!s.hold) return Z.tgt[i] < 0 && approach(i, s.side, st);
  Z.tgt[i] = -1;
  const dx = cellX(s.rally) - Z.x[i];
  const dz = cellZ(s.rally) - Z.z[i];
  const d = Math.hypot(dx, dz);
  if (d > T.rallyR && s.rally >= 0) {
    st[0] = dx / d;
    st[1] = dz / d;
  }
  return true;
}
