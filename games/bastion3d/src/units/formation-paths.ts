// Small groups reuse a nearby leader. Whole armies share a jump table for all destinations
// in the formation. Both sides keep individual orders and the same unreachable-goal rules.
import { MarchGrid } from '@wc3dev/kernels';
import { losFree, marchGoal, marchGrid, type Path } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { type Soldier, uGo } from './units.ts';

type GroupPath = { sx: number; sz: number; path: Path };
const GROUP_R2 = 12 * 12;

/** Reuses a cluster leader's A* path (or direct LOS line) so 40-unit group orders run ~1 A* instead of 40. */
function sharePath(s: Soldier, tx: number, tz: number, leaders: readonly GroupPath[]): boolean {
  if (losFree(s.x, s.z, tx, tz, s.f)) {
    s.path = [[tx, tz]];
    s.pi = 0;
    s.stuck = 0;
    return true;
  }
  for (let i = 0; i < leaders.length; i++) {
    const L = leaders[i] as GroupPath;
    if ((s.x - L.sx) ** 2 + (s.z - L.sz) ** 2 > GROUP_R2) continue;
    const p = L.path;
    const w0 = p[0] as [number, number];
    const prev = p[p.length - 2] as [number, number];
    if (!losFree(s.x, s.z, w0[0], w0[1], s.f) || !losFree(prev[0], prev[1], tx, tz, s.f)) continue;
    const copy = p.slice();
    copy[copy.length - 1] = [tx, tz];
    s.path = copy;
    s.pi = 0;
    s.stuck = 0;
    return true;
  }
  return false;
}

const LARGE_GROUP = 128;

// A squad makes one decision per member. Validation, reservations and command effects still
// run in order. Only independent point paths wait until all destinations are known.
export let squadPaths: FormationPaths | undefined;

export function planSquad(size: number, issue: () => void): void {
  const pending = size < LARGE_GROUP ? undefined : new FormationPaths(size);
  const old = squadPaths;
  squadPaths = pending;
  try {
    issue();
  } finally {
    squadPaths = old;
  }
  pending?.finish();
}

export class FormationPaths {
  private readonly leaders: GroupPath[] = [];
  private readonly army: Soldier[] = [];
  private readonly size: number;
  constructor(size: number) {
    this.size = size;
  }

  add(s: Soldier, tx: number, tz: number): void {
    if (this.size >= LARGE_GROUP) {
      this.army.push(s);
    } else if (!sharePath(s, tx, tz, this.leaders)) {
      uGo(s);
      if (s.path && s.path.length >= 2) this.leaders.push({ sx: s.x, sz: s.z, path: s.path });
    }
  }

  finish(): void {
    const army = this.army;
    for (let first = 0; first < army.length; ) {
      const f = army[first].f;
      const march = marchGrid(f);
      if (!march) {
        uGo(army[first++]);
        continue;
      }
      const orders = march.orders;
      let count = 0;
      while (count < MarchGrid.batch && first + count < army.length && army[first + count].f === f) {
        const s = army[first + count];
        const a = cellIdx(s.x, s.z);
        const b = marchGoal(a, cellIdx(s.order.x, s.order.z), f);
        orders[count * 2] = a;
        orders[count * 2 + 1] = b;
        count++;
      }
      const done = march.run(count);
      this.assign(first, done, march);
      first += done;
    }
  }

  private assign(first: number, done: number, march: MarchGrid): void {
    const army = this.army;
    const orders = march.orders;
    const cells = march.paths;
    let at = 0;
    for (let i = 0; i < done; i++) {
      const s = army[first + i];
      const n = cells[at++];
      if (n < 0 && orders[i * 2 + 1] >= 0) {
        uGo(s);
        continue;
      }
      s.path = n < 0 ? null : waypoints(s, cells, at, n);
      s.pi = 0;
      s.stuck = 0;
      if (n > 0) at += n;
    }
  }
}

function waypoints(s: Soldier, cells: Int32Array, at: number, n: number): Path {
  const path: Path = [];
  const { x, z } = s.order;
  if (!n) return cellIdx(s.x, s.z) === cellIdx(x, z) ? [[x, z]] : path;
  const first = cells[at + n - 1];
  if (!losFree(s.x, s.z, cellX(first), cellZ(first), s.f)) {
    const origin = cellIdx(s.x, s.z);
    path.push([cellX(origin), cellZ(origin)]);
  }
  for (let i = n - 1; i > 0; i--) {
    const c = cells[at + i];
    path.push([cellX(c), cellZ(c)]);
  }
  const goal = cells[at];
  const last = path[path.length - 1];
  if (goal !== cellIdx(x, z)) path.push([cellX(goal), cellZ(goal)]);
  else {
    if (!losFree(last?.[0] ?? s.x, last?.[1] ?? s.z, x, z, s.f)) path.push([cellX(goal), cellZ(goal)]);
    path.push([x, z]);
  }
  return path;
}
