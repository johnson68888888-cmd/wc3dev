// Screen-to-ground picking for full-window canvases: the point on a horizontal plane under a client point.
import * as THREE from 'three/webgpu';

/** Writes the point on the plane y = `y` under client point (x, y px) into `out`; null when the ray misses it. */
export type GroundPick = (clientX: number, clientY: number, out: THREE.Vector3) => THREE.Vector3 | null;

/** Picker for `camera` drawing the whole window; no allocation per call. */
export function groundPicker(camera: THREE.Camera, y = 0): GroundPick {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
  return (cx, cy, out) => {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, out) ? out : null;
  };
}
