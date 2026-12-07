// Screen-to-ground picking for full-window canvases: the point on the ground under a client point (a horizontal
// plane, or a height field marched between its lowest and highest points).
import * as THREE from 'three/webgpu';
import type { Ground } from './particles.ts';

/** Writes the ground point under client point (x, y px) into `out`; null when the ray misses it. */
export type GroundPick = (clientX: number, clientY: number, out: THREE.Vector3) => THREE.Vector3 | null;

/** A height field: `at(x, z)`, and its range (read on every pick, so it may change per map). */
export interface Relief {
  readonly at: Ground;
  readonly span: { readonly lo: number; readonly hi: number };
}

/** March step along the ray (m) and refinement passes once the ray is under the ground. */
const STEP = 0.25;
const REFINE = 8;

/** Picker for `camera` drawing the whole window: on the plane y = `y`, or on `relief` if given. No allocation per
 *  call. */
export function groundPicker(camera: THREE.Camera, y = 0, relief?: Relief): GroundPick {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
  return (cx, cy, out) => {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const r = ray.ray;
    if (!relief || relief.span.hi <= relief.span.lo) {
      plane.constant = -(relief ? relief.span.lo : y);
      return r.intersectPlane(plane, out) ? out : null;
    }
    return march(r, relief, out);
  };
}

/** First point where the ray dips under the height field, between its top and bottom planes. */
function march(r: THREE.Ray, relief: Relief, out: THREE.Vector3): THREE.Vector3 | null {
  const { lo, hi } = relief.span;
  const dy = r.direction.y;
  if (dy >= 0) return null;
  const t0 = Math.max(0, (r.origin.y - hi) / -dy);
  const t1 = (r.origin.y - lo) / -dy;
  const under = (t: number): boolean => {
    r.at(t, out);
    return out.y <= relief.at(out.x, out.z);
  };
  let a = t0;
  let b = t1;
  for (let t = t0; t < t1; t += STEP)
    if (under(t)) {
      b = t;
      break;
    } else a = t;
  for (let k = 0; k < REFINE; k++) {
    const m = (a + b) / 2;
    if (under(m)) b = m;
    else a = m;
  }
  r.at(b, out);
  out.y = relief.at(out.x, out.z);
  return out;
}
