// Candidate rows live only for this query. A shape lookup is read-only, and cannot gather or deal damage.
// Store the rank once. Area abilities copy the selected bodies out before a hit can start a nested query.
import { hypot } from '@wc3dev/core';
import { ZT } from '../data/zombies.ts';
import { canHit } from '../sim/faction.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import { GUEST } from './guest.ts';
import { SOL } from './units.ts';

/** An optional line-of-fire test. It must not search for targets itself. */
interface Aim {
  open(x: number, z: number): boolean;
}

let rank = new Float64Array(256);
let keys = new Int32Array(256);
let rows = new Int32Array(256);

function add(n: number, slot: number, key: number, edge: number): number {
  rank[n] = edge;
  keys[n] = key;
  rows[n] = slot;
  return n + 1;
}

/** Zombies have positive keys. Soldiers have negative keys and use complemented slots in the scratch. */
function gather(f: number, x: number, z: number, r: number): number {
  const size = Z.n + SOL.length;
  if (size > rank.length) {
    rank = new Float64Array(size * 2);
    keys = new Int32Array(size * 2);
    rows = new Int32Array(size * 2);
  }
  const count = zGather(x, z, r + 2);
  const hits = zHits();
  let n = 0;
  for (let k = 0; k < count; k++) {
    const i = hits[k];
    if (Z.state[i] === ZSTATE.dying || Z.state[i] === ZSTATE.dormant || !canHit(f, Z.f[i])) continue;
    const shape = Z.rank[i] ? GUEST.rules.shape(i) : undefined;
    const d = hypot(Z.x[i] - x, Z.z[i] - z) - (shape?.body ?? ZT[Z.type[i]].rad);
    if (d <= r) n = add(n, i, Z.id[i], d);
  }
  return addSoldiers(f, x, z, r, n);
}

function addSoldiers(f: number, x: number, z: number, r: number, offset: number): number {
  let n = offset;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (!s.alive || !canHit(f, s.f) || (s.def.guest && GUEST.rules.hides(s))) continue;
    const d = hypot(s.x - x, s.z - z) - (s.def.guest?.body ?? 0.35);
    if (d <= r) n = add(n, ~i, -s.id, d);
  }
  return n;
}

/** Original area order, including exact edge ties. */
function compare(a: number, b: number): number {
  return rank[a] - rank[b] || keys[a] - keys[b];
}
const order: number[] = [];

/** Valid only until the next query. The caller snapshots each row before applying the effect. */
export function sortedFoes(f: number, x: number, z: number, r: number): readonly number[] {
  const n = gather(f, x, z, r);
  order.length = n;
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort(compare);
  for (let i = 0; i < n; i++) order[i] = rows[order[i]];
  return order;
}

/** First by body edge, as for an area strike. */
export function firstFoe(f: number, x: number, z: number, r: number, but?: ReadonlySet<number>): number {
  const n = gather(f, x, z, r);
  let best = -1;
  for (let i = 0; i < n; i++) {
    if ((best < 0 || compare(i, best) < 0) && !but?.has(keys[i])) best = i;
  }
  return best < 0 ? 0 : keys[best];
}

/** Count only; no sorting or snapshots for a crowd threshold. */
export const countFoes = (f: number, x: number, z: number, r: number): number => gather(f, x, z, r);

function closer(d: number, far: number, best: number, k: number): boolean {
  return d < far || (d === far && best >= 0 && compare(k, best) < 0);
}

/** Guns measure to the centre in [min,max). Equal centres keep the same edge and key order as an area strike. */
export function nearestAim(
  f: number,
  x: number,
  z: number,
  max: number,
  min: number,
  but?: ReadonlySet<number>,
  aim?: Aim,
): number {
  const n = gather(f, x, z, max);
  let best = -1;
  let far = max;
  for (let k = 0; k < n; k++) {
    const i = rows[k];
    const px = i < 0 ? SOL[~i].x : Z.x[i];
    const pz = i < 0 ? SOL[~i].z : Z.z[i];
    const dx = px - x;
    const dz = pz - z;
    if (dx * dx + dz * dz > far * far + 1e-8) continue;
    const d = Math.hypot(dx, dz);
    if (d < min || !closer(d, far, best, k) || but?.has(keys[k])) continue;
    if (aim && !aim.open(px, pz)) continue;
    best = k;
    far = d;
  }
  return best < 0 ? 0 : keys[best];
}
