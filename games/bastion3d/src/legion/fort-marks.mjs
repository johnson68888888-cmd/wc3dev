// Terrain-conforming burn, frost and corrosion marks reuse their buffers at successive landings.

import { fbm, snoise } from '@wc3dev/render';
import { positionWorld, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import { ramp } from './fort-motion.mjs';
export function scar(l) {
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const power = uniform(0);
  const spread = uniform(0);
  const xy = uv().sub(0.5).mul(2);
  const noise = fbm(positionWorld.mul(3.1));
  const fine = snoise(positionWorld.mul(16));
  const r = xy.length().add(noise.mul(0.234)).add(fine.mul(0.042));
  const wet = smoothstep(0.02, 0.085, spread.sub(r));
  const cracks = fbm(positionWorld.mul(4.6)).abs().mul(14).oneMinus().max(0);
  const d = smoothstep(0.18, 0.74, r);
  const active = fine.mul(0.29).add(noise.mul(0.48)).add(d.mul(0.67)).add(0.26).clamp(0, 1);
  mat.colorNode =
    l.k === 0
      ? vec3(0.024, 0.046, 0.004).add(vec3(0.185, 0.44, 0.009).mul(active.pow(2)).mul(power))
      : l.k === 1
        ? vec3(0.022, 0.09, 0.15).add(vec3(0.044, 0.7, 1.14).mul(cracks.mul(active)))
        : vec3(0.092, 0.049, 0.028)
            .mul(active)
            .add(vec3(0.89, 0.25, 0.023).mul(cracks.mul(power.pow(9))));
  mat.opacityNode = wet.mul(power).mul(0.9);
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -2;
  const width = l.k === 1 ? 2.1 : 4.35;
  const geo = new T.PlaneGeometry(width, width, 22, 22).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const flat = pos.array.slice();
  l.place = () => {
    for (let i = 0; i < pos.count; i++) {
      const x = flat[i * 3] + l.center.x;
      const z = flat[i * 3 + 2] + l.center.z;
      pos.setXYZ(i, x, groundY(x, z) + 0.018, z);
    }
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
  };
  const mark = new T.Mesh(geo, mat);
  mark.visible = false;
  mark.renderOrder = 1;
  l.line.add(mark);
  return (t) => {
    const age = t - (l.k === 0 ? 0.112 : 0);
    const end = [2.35, 2.19, 1.4][l.k];
    power.value = ramp(0, 0.073, age) * (1 - ramp(end * 0.42, end, age));
    spread.value = ramp(-0.07, 0.33, age) * [0.762, 0.73, 0.654][l.k];
    mark.visible = power.value > 0;
  };
}
