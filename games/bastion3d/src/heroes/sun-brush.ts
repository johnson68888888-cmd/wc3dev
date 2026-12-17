// A single warmed, alpha-blended mesh for the blademaster's ink, gilded edge and split filaments.
import * as THREE from 'three/webgpu';
import { strokeMaterial } from '../fx/strike-batch.ts';
import { scene } from '../render/render.ts';

const steps = 48;
const limit = 3;
const bands = [
  [-0.25, 0.03, 0.018, 0.012, 0],
  [-0.05, 0.014, 0.011, 0.025, 0.55],
  [0.18, 0.06, 0.024, 0.01, 0.87],
  [0.48, 0.13, 0.053, 0.01, 0.85],
  [0.62, 1.32, 0.47, 0.045, 0.74],
  [0.72, 4.8, 2.45, 0.38, 0.99],
  [0.78, 6.5, 5.3, 2.4, 1],
  [0.85, 3.5, 1.23, 0.04, 0.82],
  [0.91, 0.7, 0.21, 0.01, 0],
  [1.01, 2.7, 1.04, 0.05, 0],
  [1.045, 5, 3.2, 0.74, 0.87],
  [1.085, 1.8, 0.65, 0.01, 0],
] as const;
const n = bands.length;
const capacity = limit * (steps + 1) * n;
const xyz = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
const rgba = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', xyz);
// Keep the shared stroke pipeline's layout. These ribbons have no joint influences.
geometry.setAttribute('joints', new THREE.BufferAttribute(new Float32Array(capacity * 4), 4));
geometry.setAttribute('color', rgba);
const indices: number[] = [];
for (let k = 0; k < limit; k++)
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = (k * (steps + 1) + i) * n + j;
      indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
geometry.setIndex(indices);
const material = strokeMaterial();
export const sunlight = new THREE.Mesh(geometry, material);
sunlight.visible = false;
sunlight.name = 'Sunlit strokes';
sunlight.frustumCulled = false;
sunlight.renderOrder = 3;
scene.add(sunlight);

// The blade's emissive map is cyan. Restore its original tint between strokes.
export function gild(mats: readonly THREE.MeshStandardMaterial[], wind: number, flare: number): void {
  const k = sunlight.visible ? 1 : flare;
  for (const m of mats) {
    m.color.setRGB(1 - 0.62 * wind, 1 - 0.16 * wind, 1 + 0.6 * wind);
    m.emissive.setRGB(1 + 13 * k, 1 - 0.33 * k, 1 - 0.955 * k);
  }
}

function section(
  k: number,
  i: number,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  alpha: number,
): void {
  const t = i / steps;
  const plume = Math.sin(t * Math.PI);
  const fringe = Math.sin(i * 1.3 + k * 2) * 0.052 + Math.sin(i * 0.47) * 0.09;
  for (let j = 0; j < n; j++) {
    const [offset, r, g, b, a] = bands[j];
    const v = offset - 0.78 + fringe * (j < 5 ? 0.8 : j > 8 ? 0.31 : 0.085);
    const row = (k * (steps + 1) + i) * n + j;
    xyz.setXYZ(row, x + dx * v, y + dy * v, z + dz * v);
    rgba.setXYZW(row, r, g, b, a * alpha * Math.min(1, plume * 6));
  }
}
function finish(count: number): void {
  geometry.setDrawRange(0, count * steps * (n - 1) * 6);
  xyz.needsUpdate = true;
  rgba.needsUpdate = true;
  sunlight.visible = true;
}

/** Arc coordinates are world metres. The bright leading rim finishes at the tracked blade tip. */
export function sunArc(
  k: number,
  p: THREE.Vector3,
  yaw: number,
  length: number,
  r: number,
  rise: number,
  width: number,
  alpha: number,
): void {
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = yaw - length * (1 - t);
    const x = Math.sin(a);
    const z = Math.cos(a);
    const w = width * Math.sin(Math.PI * t) ** 0.68 * (0.4 + 0.73 * t);
    const radius = r * (1 - 0.085 * (1 - t));
    section(k, i, p.x + x * radius, p.y + rise * (1 - t), p.z + z * radius, x * w, 0.26 * w, z * w, alpha);
  }
  finish(k + 1);
}

/** Three converging wakes inside the dash corridor, fading from the departure end. */
export function sunDash(start: THREE.Vector3, end: THREE.Vector3, age: number, width: number): void {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  for (let k = 0; k < 3; k++)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const span = Math.sin(t * Math.PI);
      const side = (k - 1) * width * 0.35 * span;
      const w = span * (k === 1 ? 0.51 : 0.27);
      const y = start.y + (end.y - start.y) * t + Math.sin(t * Math.PI * 2) * 0.25 * (k - 1);
      section(
        k,
        i,
        start.x + dx * t + (dz / len) * side,
        y,
        start.z + dz * t - (dx / len) * side,
        (dz / len) * w,
        w * 0.7,
        (-dx / len) * w,
        Math.max(0, 1 - age * (1.5 - t * 0.5)),
      );
    }
  finish(3);
}
