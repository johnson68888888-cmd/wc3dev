// Night sky dome centred on the camera: gradient, moon disc and halo, twinkling stars, drifting clouds, fog horizon.
import { fbm, snoise } from '@wc3dev/render';
import {
  cameraPosition,
  clamp,
  dot,
  Fn,
  floor,
  fract,
  max,
  mix,
  normalize,
  positionGeometry,
  positionLocal,
  pow,
  sin,
  smoothstep,
  step,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FOG, MOON_DIR, scene } from './render.ts';
import { GU } from './uniforms.ts';

const uFog = uniform(FOG);
const uMoon = uniform(MOON_DIR);

const skyColor = Fn(() => {
  const d = normalize(positionGeometry);
  const h = clamp(d.y, 0, 1);
  const col = mix(uFog.mul(1.25), vec3(0.004, 0.006, 0.012), pow(h, 0.45)).toVar();
  const md = max(dot(d, uMoon), 0);
  col.addAssign(
    vec3(0.5, 0.6, 0.8)
      .mul(pow(md, 40).mul(0.25))
      .add(vec3(0.35, 0.45, 0.6).mul(pow(md, 6).mul(0.05))),
  );
  const disc = smoothstep(0.99935, 0.9996, md);
  col.addAssign(
    vec3(2.6, 2.7, 2.9)
      .mul(disc)
      .mul(snoise(d.mul(70)).mul(0.5).add(0.5).mul(0.28).add(0.72)),
  );
  const g = floor(d.mul(220));
  const hs = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
  const twinkle = sin(GU.uTime.mul(2).add(hs.mul(50)))
    .mul(0.4)
    .add(0.6);
  const star = step(0.9975, hs)
    .mul(smoothstep(0.05, 0.35, d.y))
    .mul(twinkle)
    .mul(disc.oneMinus());
  col.addAssign(vec3(0.9, 0.95, 1.2).mul(star));
  const cp = d.xz.div(d.y.add(0.12));
  const drift = vec2(GU.uTime.mul(0.004), 0);
  const cl = smoothstep(0, 0.55, fbm(vec3(cp.mul(0.9).add(drift), 1.3))).mul(smoothstep(0, 0.25, d.y));
  const cloud = vec3(0.03, 0.035, 0.045).add(vec3(0.25, 0.3, 0.4).mul(pow(md, 10).mul(0.6)));
  col.assign(mix(col, cloud, cl.mul(0.85)));
  return mix(uFog, col, smoothstep(-0.02, 0.2, d.y));
});

const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
mat.colorNode = skyColor();
// the dome moves with the camera on the GPU (no per-frame CPU update)
mat.positionNode = positionLocal.add(cameraPosition);
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 64, 32), mat);
sky.renderOrder = -1;
sky.frustumCulled = false;
scene.add(sky);
