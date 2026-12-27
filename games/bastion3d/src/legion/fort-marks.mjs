// Terrain-conforming burn, frost and corrosion marks reuse their buffers at successive landings.

import { fbm, InstanceRows, markLate, snoise } from '@wc3dev/render';
import { attribute, positionGeometry, positionWorld, smoothstep, uv, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { scene } from '../render/render.ts';
import { cornerHeight } from '../world/corner-tex.ts';
import { ramp } from './fort-motion.mjs';

const pools = [];
const ends = [2.35, 2.19, 1.4];
const sizes = [0.762, 0.73, 0.654];

function pool(k, limit, batch = scene) {
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const p = attribute('aScar', 'vec4');
  const xz = positionGeometry.xz.add(p.xy);
  mat.positionNode = vec3(xz.x, cornerHeight(xz).add(0.018), xz.y);
  const power = p.z.toVarying();
  const spread = p.w.toVarying();
  const xy = uv().sub(0.5).mul(2);
  const noise = fbm(positionWorld.mul(3.1));
  const fine = snoise(positionWorld.mul(16));
  const r = xy.length().add(noise.mul(0.234)).add(fine.mul(0.042));
  const wet = smoothstep(0.02, 0.085, spread.sub(r));
  const cracks = fbm(positionWorld.mul(4.6)).abs().mul(14).oneMinus().max(0);
  const d = smoothstep(0.18, 0.74, r);
  const active = fine.mul(0.29).add(noise.mul(0.48)).add(d.mul(0.67)).add(0.26).clamp(0, 1);
  mat.colorNode =
    k === 0
      ? vec3(0.024, 0.046, 0.004).add(vec3(0.185, 0.44, 0.009).mul(active.pow(2)).mul(power))
      : k === 1
        ? vec3(0.022, 0.09, 0.15).add(vec3(0.044, 0.7, 1.14).mul(cracks.mul(active)))
        : vec3(0.092, 0.049, 0.028)
            .mul(active)
            .add(vec3(0.89, 0.25, 0.023).mul(cracks.mul(power.pow(9))));
  mat.opacityNode = wet.mul(power).mul(0.9);
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -2;
  const width = k === 1 ? 2.1 : 4.35;
  const plane = new T.PlaneGeometry(width, width, 22, 22).rotateX(-Math.PI / 2);
  const geo = new T.InstancedBufferGeometry().setIndex(plane.index);
  geo.setAttribute('position', plane.attributes.position).setAttribute('uv', plane.attributes.uv);
  const rows = new InstanceRows(geo, limit, { aScar: 4 });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  markLate(mesh);
  batch.add(mesh);
  return { rows, mesh };
}
export function prepareScars(batch, limit) {
  for (let k = 0; k < sizes.length; k++) pools[k] = pool(k, limit, batch);
  finishScars();
}
export function scar(l, t, limit) {
  const k = l.k;
  const age = t - (k === 0 ? 0.112 : 0);
  const end = ends[k];
  const power = ramp(0, 0.073, age) * (1 - ramp(end * 0.42, end, age));
  if (!power) return;
  pools[k] ??= pool(k, limit);
  const { rows } = pools[k];
  const i = rows.take();
  if (i < 0) return;
  const a = rows.data;
  a[i] = l.center.x;
  a[i + 1] = l.center.z;
  a[i + 2] = power;
  a[i + 3] = ramp(-0.07, 0.33, age) * sizes[k];
}
export function finishScars() {
  for (const p of pools) if (p) p.rows.end(p.mesh);
}
