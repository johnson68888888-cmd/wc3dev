// Where a ray meets an upright box: the building or landmark the pointer truly rests on, however near the camera.

/** A ray in metres: `t` along (dx, dy, dz) from (x, y, z). */
export interface Ray {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}
/** Middle of the floor, half sizes across x and z, and height. */
interface Box {
  x: number;
  y: number;
  z: number;
  hx: number;
  hz: number;
  h: number;
}

/** Distance along the ray to the box, 0 from inside it; infinite when it misses or lies behind the camera. */
export function boxHit(r: Ray, b: Box): number {
  let near = 0;
  let far = Number.POSITIVE_INFINITY;
  const slab = (from: number, way: number, lo: number, hi: number): void => {
    if (Math.abs(way) < 1e-9) {
      if (from < lo || from > hi) far = Number.NEGATIVE_INFINITY;
      return;
    }
    const [a, c] = [(lo - from) / way, (hi - from) / way];
    near = Math.max(near, Math.min(a, c));
    far = Math.min(far, Math.max(a, c));
  };
  slab(r.x, r.dx, b.x - b.hx, b.x + b.hx);
  slab(r.y, r.dy, b.y, b.y + b.h);
  slab(r.z, r.dz, b.z - b.hz, b.z + b.hz);
  return near <= far ? near : Number.POSITIVE_INFINITY;
}
