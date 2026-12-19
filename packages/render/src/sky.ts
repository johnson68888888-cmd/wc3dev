// Night sky dome centred on the camera: gradient, moon disc and halo, twinkling stars, drifting clouds, fog horizon.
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
import { fbm, snoise } from './noise.ts';

export interface NightSkyOpts {
  /** horizon colour (match the scene fog) */
  fog: THREE.Color;
  moonDir: THREE.Vector3;
  /** seconds, for twinkle and cloud drift */
  time: THREE.Node<'float'>;
  /** nothing farther away shows: the sky is drawn last */
  radius: number;
}

function skyColor(fog: THREE.Color, moonDir: THREE.Vector3, time: THREE.Node<'float'>): THREE.Node<'vec3'> {
  const uFog = uniform(fog);
  const uMoon = uniform(moonDir);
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
  const twinkle = sin(time.mul(2).add(hs.mul(50)))
    .mul(0.4)
    .add(0.6);
  const star = step(0.9975, hs)
    .mul(smoothstep(0.05, 0.35, d.y))
    .mul(twinkle)
    .mul(disc.oneMinus());
  col.addAssign(vec3(0.9, 0.95, 1.2).mul(star));
  const cp = d.xz.div(d.y.add(0.12));
  const drift = vec2(time.mul(0.004), 0);
  const cl = smoothstep(0, 0.55, fbm(vec3(cp.mul(0.9).add(drift), 1.3))).mul(smoothstep(0, 0.25, d.y));
  const cloud = vec3(0.03, 0.035, 0.045).add(vec3(0.25, 0.3, 0.4).mul(pow(md, 10).mul(0.6)));
  col.assign(mix(col, cloud, cl.mul(0.85)));
  return mix(uFog, col, smoothstep(-0.02, 0.2, d.y));
}

/** Sky dome mesh (add it to the scene); it follows the camera on the GPU, so it needs no per-frame update. */
export function nightSky(o: NightSkyOpts): THREE.Mesh {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  mat.colorNode = Fn(() => skyColor(o.fog, o.moonDir, o.time))();
  mat.positionNode = positionLocal.add(cameraPosition);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(o.radius, 64, 32), mat);
  sky.renderOrder = 2; // after everything solid, the ground too: only the pixels left over run its noise
  sky.frustumCulled = false;
  return sky;
}
