// zombie flow field (multi-source Dijkstra from player buildings) and A* for soldiers.
import './world.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { blockedAt, cellIdx, cx2w, gBld, gBlock, inMap, N, NN } from './world.js';
import { BLD } from './buildings.js';
export const fDist = new Float32Array(NN).fill(Infinity);
export const fNext = new Int32Array(NN).fill(-1);
const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];
export const FLOW = { dirty: true, last: -1, soft: false, softT: 0 }; // soft: wall hp changed, recompute the flow field soon
// binary min-heap on (key, value)
class Heap {
  constructor(cap) {
    this.k = new Float32Array(cap);
    this.v = new Int32Array(cap);
    this.n = 0;
  }
  push(key, val) {
    if (this.n >= this.k.length) {
      const k = new Float32Array(this.k.length * 2),
        v = new Int32Array(this.k.length * 2);
      k.set(this.k);
      v.set(this.v);
      this.k = k;
      this.v = v;
    }
    let i = this.n++;
    const K = this.k,
      V = this.v;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] <= key) break;
      K[i] = K[p];
      V[i] = V[p];
      i = p;
    }
    K[i] = key;
    V[i] = val;
  }
  pop() {
    const K = this.k,
      V = this.v,
      top = V[0];
    this.topKey = K[0];
    const n = --this.n;
    if (n === 0) return top;
    const key = K[n],
      val = V[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && K[c + 1] < K[c]) c++;
      if (K[c] >= key) break;
      K[i] = K[c];
      V[i] = V[c];
      i = c;
    }
    K[i] = key;
    V[i] = val;
    return top;
  }
}
const flowHeap = new Heap(NN * 2);
// Cost to step into cell c (Infinity = impassable). Walls are passable at a cost: zombies break through them.
function stepCost(c) {
  const b = gBlock[c];
  if (b === 0) return 1;
  if (b === 1) return Infinity;
  const bl = BLD[gBld[c]];
  return bl && bl.def.wall ? 6 + bl.hp / 45 : 1;
}
export function computeFlow() {
  fDist.fill(Infinity);
  fNext.fill(-1);
  const H = flowHeap;
  H.n = 0;
  for (const b of BLD)
    if (b && b.alive && !b.def.wall)
      for (const c of b.cells) {
        fDist[c] = 0;
        H.push(0, c);
      }
  while (H.n) {
    const c = H.pop(),
      d = H.topKey;
    if (d > fDist[c]) continue;
    const ix = c % N,
      iz = (c / N) | 0;
    for (let k = 0; k < 8; k++) {
      const [dx, dz, w] = DIRS[k],
        nx = ix + dx,
        nz = iz + dz;
      if (!inMap(nx, nz)) continue;
      const nc = nz * N + nx;
      if (k >= 4 && (gBlock[iz * N + nx] !== 0 || gBlock[nz * N + ix] !== 0)) continue; // no corner cutting
      // a zombie standing on nc pays the cost of entering c (free 1, wall = time to break it, building 1 = attack)
      if (gBlock[nc] === 1) continue;
      if (gBlock[nc] === 2 && !(BLD[gBld[nc]] && BLD[gBld[nc]].def.wall)) continue; // building interiors are sources only
      const nd = d + w * stepCost(c);
      if (nd < fDist[nc]) {
        fDist[nc] = nd;
        fNext[nc] = c;
        H.push(nd, nc);
      }
    }
  }
  FLOW.dirty = false;
}

// A* for soldiers (trees and buildings block). Returns array of [x,z] waypoints or null.
const aG = new Float32Array(NN),
  aFrom = new Int32Array(NN),
  aSeen = new Uint32Array(NN);
let aStamp = 1;
const aHeap = new Heap(4096);
export function astar(sx, sz, tx, tz, maxIter = 40000) {
  let s = cellIdx(sx, sz),
    t = cellIdx(tx, tz);
  if (s < 0 || t < 0) return null;
  if (gBlock[t] !== 0) {
    t = nearestFree(t);
    if (t < 0) return null;
  }
  aStamp++;
  const H = aHeap;
  H.n = 0;
  const tix = t % N,
    tiz = (t / N) | 0;
  const hf = (c) => {
    const dx = Math.abs((c % N) - tix),
      dz = Math.abs(((c / N) | 0) - tiz);
    return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
  };
  aG[s] = 0;
  aFrom[s] = -1;
  aSeen[s] = aStamp;
  H.push(hf(s), s);
  let found = false,
    it = 0;
  while (H.n && it++ < maxIter) {
    const c = H.pop();
    if (c === t) {
      found = true;
      break;
    }
    const ix = c % N,
      iz = (c / N) | 0,
      g = aG[c];
    for (let k = 0; k < 8; k++) {
      const [dx, dz, w] = DIRS[k],
        nx = ix + dx,
        nz = iz + dz;
      if (!inMap(nx, nz)) continue;
      const nc = nz * N + nx;
      if (gBlock[nc] !== 0 && nc !== s) continue;
      if (k >= 4 && (gBlock[iz * N + nx] !== 0 || gBlock[nz * N + ix] !== 0)) continue;
      const ng = g + w;
      if (aSeen[nc] !== aStamp || ng < aG[nc]) {
        aSeen[nc] = aStamp;
        aG[nc] = ng;
        aFrom[nc] = c;
        H.push(ng + hf(nc), nc);
      }
    }
  }
  if (!found) return null;
  const path = [];
  for (let c = t; c !== -1 && c !== s; c = aFrom[c]) path.push(c);
  path.reverse();
  // string-pull: drop waypoints that have line of sight from the previous kept one
  const out = [];
  let px = sx,
    pz = sz;
  for (let i = 0; i < path.length; i++) {
    const c = path[i],
      nxt = path[i + 1];
    if (nxt !== undefined && losFree(px, pz, cx2w(nxt % N), cx2w((nxt / N) | 0))) continue;
    const wx = cx2w(c % N),
      wz = cx2w((c / N) | 0);
    out.push([wx, wz]);
    px = wx;
    pz = wz;
  }
  if (out.length) {
    out[out.length - 1] = [tx, tz];
    if (gBlock[cellIdx(tx, tz)] !== 0) out[out.length - 1] = [cx2w(t % N), cx2w((t / N) | 0)];
  }
  return out;
}
function losFree(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0),
    n = Math.ceil(d / 0.35);
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      x = x0 + (x1 - x0) * t,
      z = z0 + (z1 - z0) * t;
    for (const [ox, oz] of [
      [0.3, 0.3],
      [-0.3, 0.3],
      [0.3, -0.3],
      [-0.3, -0.3],
    ])
      if (blockedAt(x + ox, z + oz)) return false;
  }
  return true;
}
export function nearestFree(c) {
  const ix = c % N,
    iz = (c / N) | 0;
  for (let r = 1; r < 12; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = ix + dx,
          nz = iz + dz;
        if (!inMap(nx, nz)) continue;
        const nc = nz * N + nx;
        if (gBlock[nc] === 0) return nc;
      }
  return -1;
}
