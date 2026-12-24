// New-game sleeping groups and the free terrain shared with camp placement.
import { hypot, rng, TAU } from '@wc3dev/core';
import { CAMPS } from '../data/camps.ts';
import { DORMANT } from '../data/game.ts';
import { BASE_SIZE } from '../data/map.ts';
import { ZTYPE } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { domainAt } from '../world/domain-ground.ts';
import { fDist } from '../world/flow.ts';
import { blockedAt, CAMP, cellIdx, cellX, cellZ, HALF, MAP, N, NN } from '../world/grid.ts';
import { spawnable } from './wave-sides.ts';
import { Z, zSpawn } from './zombies.ts';

let discMask = new Uint8Array(0);

/** Marks (1) the cells whose centre lies within r of a camp centre; returns the module-scratch mask. */
function campDiscMask(r: number): Uint8Array {
  if (discMask.length < NN) discMask = new Uint8Array(NN);
  const m = discMask;
  m.fill(0, 0, NN);
  const rr = r * r;
  const k = Math.ceil(r) + 1;
  for (const camp of G.camps) {
    const cx = Math.floor(camp.x + HALF);
    const cz = Math.floor(camp.z + HALF);
    for (let iz = Math.max(0, cz - k); iz <= Math.min(N - 1, cz + k); iz++) {
      const dz = iz - HALF + 0.5 - camp.z;
      for (let ix = Math.max(0, cx - k); ix <= Math.min(N - 1, cx + k); ix++) {
        const dx = ix - HALF + 0.5 - camp.x;
        if (dx * dx + dz * dz < rr) m[iz * N + ix] = 1;
      }
    }
  }
  return m;
}

/** Spawnable cells whose centre is more than `near` m from the camp and within `far` of the map centre (square bound
 *  for off-centre spawns so far corners populate too), not marked in `skip`. */
export function freeCellsInRing(near: number, far: number, skip?: Uint8Array): number[] {
  const out: number[] = [];
  const n2 = near * near;
  const f2 = far * far;
  const centred = CAMP.x === 0 && CAMP.z === 0;
  for (let c = 0; c < NN; c++) {
    if (!spawnable(c) || (skip !== undefined && skip[c] === 1)) continue;
    const x = cellX(c);
    const z = cellZ(c);
    const dx = x - CAMP.x;
    const dz = z - CAMP.z;
    const inBound = centred ? x * x + z * z < f2 : Math.abs(x) < far && Math.abs(z) < far;
    if (dx * dx + dz * dz > n2 && inBound) out.push(c);
  }
  return out;
}

/** Sleeping groups on a map of half-size `half`: DORMANT.groups scaled by the ring's area. */
export function dormantGroups(half: number): number {
  const ring = (h: number): number => (h - DORMANT.edge) ** 2 - DORMANT.near ** 2;
  return Math.round((DORMANT.groups * ring(half)) / ring(BASE_SIZE / 2));
}

/** Places the sleeping groups of a new game (fixed per map and difficulty, independent of the sim seed). */
export function spawnDormant(diff: number): number {
  const r = rng(MAP.seed + Math.floor(diff * 10));
  const r1 = HALF - DORMANT.edge;
  const cand = freeCellsInRing(DORMANT.near, r1, campDiscMask(CAMPS.clear));
  const centers: [number, number][] = [];
  const groups = dormantGroups(HALF);
  for (let k = 0; k < DORMANT.tries && centers.length < groups; k++) {
    const c = cand[Math.floor(r() * cand.length)];
    if (c === undefined) break;
    const x = cellX(c);
    const z = cellZ(c);
    if (centers.some(([a, b]) => hypot(a - x, b - z) < DORMANT.spacing)) continue;
    centers.push([x, z]);
  }
  let n = 0;
  for (const [x, z] of centers) {
    if (Z.n >= DORMANT.cap) break;
    n += spawnGroup(r, x, z);
  }
  return n;
}

function spawnGroup(r: () => number, x: number, z: number): number {
  const S = DORMANT.size;
  const d = hypot(x - CAMP.x, z - CAMP.z);
  const cnt = Math.round((S.base + r() * S.rand + d * S.perMetre) * Math.sqrt(G.diff));
  let n = 0;
  for (let i = 0; i < cnt && Z.n < DORMANT.cap; i++) {
    const a = r() * TAU;
    const rr = Math.sqrt(r()) * DORMANT.radius;
    const px = x + Math.cos(a) * rr;
    const pz = z + Math.sin(a) * rr;
    if (domainAt(px, pz) || blockedAt(px, pz) || fDist[cellIdx(px, pz)] === Number.POSITIVE_INFINITY) continue;
    const type =
      d > DORMANT.fatFrom && r() < DORMANT.fatChance
        ? ZTYPE.fat
        : r() < DORMANT.runnerChance
          ? ZTYPE.runner
          : ZTYPE.walker;
    zSpawn(type, px, pz, false);
    n++;
  }
  return n;
}
