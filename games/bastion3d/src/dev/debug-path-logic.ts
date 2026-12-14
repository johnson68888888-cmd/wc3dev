// Pathing overlay logic (no three / DOM): #debug= hash parsing, cell kinds from flow costs, flow arrow vectors and
// line segments, the camera window of cells, the hovered cell's cost line.

/** Cell kinds drawn by the overlay; their colours are PATH_DEBUG.colors[kind]. */
export const PATH_KIND = ['walk', 'narrow', 'wall', 'source', 'unreached', 'blocked'] as const;
export type PathKind = (typeof PATH_KIND)[number];
const { 0: WALK, 1: NARROW, 2: WALL, 3: SOURCE, 4: UNREACHED, 5: BLOCKED } = PATH_KIND;

/** True when the URL hash names debug view `name` (`#debug=path`, `#perf#debug=path,other`). */
export function debugViewOn(hash: string, name: string): boolean {
  for (const part of hash.split('#')) {
    if (part.startsWith('debug=') && part.slice(6).split(',').includes(name)) return true;
  }
  return false;
}

/**
 * Kind of a cell from its zombie step cost (`flowEnter`), whether it is free ground and its flow distance:
 * Infinity cost blocks; distance 0 is a source (a building); a breakable non-free cell is a wall; cost > 1 a narrow
 * passage; free ground the field never reached is cut off.
 */
export function cellKind(cost: number, free: boolean, dist: number): PathKind {
  if (cost === Number.POSITIVE_INFINITY) return BLOCKED;
  if (dist === 0) return SOURCE;
  if (!free) return WALL;
  if (dist === Number.POSITIVE_INFINITY) return UNREACHED;
  return cost > 1 ? NARROW : WALK;
}

/** Writes the unit (dx, dz) from cell c toward next[c] into out; false (out zeroed) at sources / unreachable. */
export function flowArrow(c: number, next: Int32Array, n: number, out: Float32Array): boolean {
  const t = next[c];
  if (t < 0) {
    out[0] = 0;
    out[1] = 0;
    return false;
  }
  const dx = (t % n) - (c % n);
  const dz = ((t / n) | 0) - ((c / n) | 0);
  const len = Math.hypot(dx, dz);
  out[0] = dx / len;
  out[1] = dz / len;
  return true;
}

/** Arrow look: shaft length, head length and head angle (rad off the shaft). */
export interface ArrowShape {
  arrow: number;
  head: number;
  headAngle: number;
}

/**
 * Writes an arrow centred on (x, z) along unit (dx, dz) as 3 segments (shaft, two head strokes) of x, z pairs:
 * 12 numbers from out[o]; returns the next offset.
 */
export function arrowSegs(
  x: number,
  z: number,
  dx: number,
  dz: number,
  s: ArrowShape,
  out: Float32Array,
  o: number,
): number {
  const h = s.arrow / 2;
  const tx = x + dx * h;
  const tz = z + dz * h;
  out[o] = x - dx * h;
  out[o + 1] = z - dz * h;
  out[o + 2] = tx;
  out[o + 3] = tz;
  const c = Math.cos(s.headAngle) * s.head;
  const sn = Math.sin(s.headAngle) * s.head;
  for (let k = 0; k < 2; k++) {
    const side = k === 0 ? 1 : -1;
    const p = o + 4 + k * 4;
    out[p] = tx;
    out[p + 1] = tz;
    out[p + 2] = tx - dx * c - dz * sn * side;
    out[p + 3] = tz - dz * c + dx * sn * side;
  }
  return o + 12;
}

/** Cell bounds [x0, z0, x1, z1] (inclusive) within r cells of (ix, iz), clipped to the n × n grid, into out. */
export function cellWindow(ix: number, iz: number, r: number, n: number, out: Int32Array): Int32Array {
  out[0] = Math.max(0, ix - r);
  out[1] = Math.max(0, iz - r);
  out[2] = Math.min(n - 1, ix + r);
  out[3] = Math.min(n - 1, iz + r);
  return out;
}

const num = (v: number): string => (v === Number.POSITIVE_INFINITY ? '∞' : `${Math.round(v * 10) / 10}`);
/** Readout for the hovered cell: index, kind, step cost and flow distance to the nearest building. */
export function costLine(c: number, kind: PathKind, cost: number, dist: number): string {
  return `cell ${c} ${kind} · cost ${num(cost)} · dist ${num(dist)}`;
}
