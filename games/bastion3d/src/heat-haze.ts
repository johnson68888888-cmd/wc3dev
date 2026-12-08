// Heat shimmer above lit flames: one instanced batch of camera-facing quads that refracts the scene behind it with a
// scrolling-noise UV offset (viewportSharedTexture). View only; fainter at night, off under REDUCED.
import { noise3 } from '@wc3dev/core';
import { fbm, setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import { attribute, screenUV, smoothstep, uv, vec2, vec3, vec4, viewportSharedTexture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { HAZE } from './data/view.ts';
import { REDUCED } from './env.ts';
import { nightLook } from './night-view.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

/** Shimmer strength of one flame at time `t` (s): 0 at size 0, rises with size to at most HAZE.strength (UV units). */
export function hazeOffset(t: number, seed: number, size: number): number {
  const k = Math.min(1, Math.max(0, size));
  const n = Math.min(1, Math.abs(noise3(t * HAZE.speed, seed, 7.3)));
  return HAZE.strength * k * (1 - HAZE.pulse + HAZE.pulse * n);
}

function hazeMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
  m.side = THREE.DoubleSide;
  const amp = attribute<'float'>('aAmp');
  const seed = attribute<'float'>('aSeed');
  const p = vec2(uv().x.mul(2).sub(1), uv().y);
  const t = GU.uTime.mul(HAZE.speed);
  const n = fbm(vec3(p.x.mul(HAZE.scale), p.y.mul(HAZE.scale).sub(t), seed));
  const m2 = fbm(vec3(p.y.mul(HAZE.scale), p.x.mul(HAZE.scale), seed.add(t)));
  // offsets fade to nothing at the quad's edge and base, so the quad never shows a seam
  const edge = smoothstep(1, HAZE.edge, p.x.abs())
    .mul(smoothstep(0, HAZE.edge, p.y))
    .mul(smoothstep(1, 1 - HAZE.edge, p.y));
  const off = vec2(n, m2).mul(amp).mul(edge);
  m.colorNode = vec4(viewportSharedTexture(screenUV.add(off)).rgb, 1);
  return m;
}

const geo = new THREE.PlaneGeometry(HAZE.w, HAZE.h).translate(0, HAZE.h / 2, 0);
const amps = new THREE.InstancedBufferAttribute(new Float32Array(HAZE.max), 1);
const seeds = new THREE.InstancedBufferAttribute(new Float32Array(HAZE.max), 1);
geo.setAttribute('aAmp', amps);
geo.setAttribute('aSeed', seeds);
const mesh = new THREE.InstancedMesh(geo, hazeMat(), HAZE.max);
mesh.frustumCulled = false;
// drawn after the opaque scene and the flames' additive glow
mesh.renderOrder = 1;
showInstances(mesh, 0);
scene.add(mesh);
let n = 0;

/** Whether a flame at squared distance `d2` from the camera gets a haze quad (HAZE.range). */
export const hazeNear = (d2: number): boolean => d2 < HAZE.range * HAZE.range;

/** Adds a haze quad above the flame based at (x, y, z) with size `s`, facing `eye`; call between begin and end. */
export function hazePush(
  x: number,
  y: number,
  z: number,
  s: number,
  seed: number,
  eye: THREE.Vector3,
  t: number,
): void {
  if (REDUCED || n >= HAZE.max) return;
  const dim = 1 - (1 - HAZE.night) * nightLook();
  setInstance(mesh, n, x, y + HAZE.y * s, z, Math.atan2(eye.x - x, eye.z - z), s);
  amps.setX(n, hazeOffset(t, seed, s) * dim);
  seeds.setX(n, seed);
  n++;
}

/** Draws the quads pushed since the last end. */
export function hazeEnd(): void {
  showInstances(mesh, n);
  uploadFirst(amps, n);
  uploadFirst(seeds, n);
  n = 0;
}
