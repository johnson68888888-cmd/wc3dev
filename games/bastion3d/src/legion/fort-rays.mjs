// One template for every snare. On the GPU three strands follow the arc and three close around the victim.
import { InstanceRows, markLate } from '@wc3dev/render';
import { attribute, cos, mix, positionGeometry, select, sin, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { scene } from '../render/render.ts';
import { ramp } from './fort-motion.mjs';
import { clock } from './works-air.mjs';

const sides = 5;
const steps = 64;
function template() {
  const geo = new T.InstancedBufferGeometry();
  const section = new T.BufferAttribute(new Float32Array(steps * 6 * sides * 3), 3);
  const faces = [];
  for (let beam = 0; beam < 6; beam++)
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < sides; j++) {
        const a = (beam * steps + i) * sides;
        const b = a + j;
        const c = a + ((j + 1) % sides);
        section.setXYZ(b, beam, i / (steps - 1), (j * 6.283185) / sides);
        if (i) faces.push(b, c, c - sides, b, c - sides, b - sides);
      }
  return geo.setAttribute('position', section).setIndex(faces);
}

function material() {
  const m = new T.MeshBasicNodeMaterial({
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  m.forceSinglePass = true;
  const source = attribute('aSource', 'vec4');
  const hit = attribute('aHit', 'vec4');
  const trap = attribute('aTrap', 'vec4');
  const beam = positionGeometry.x;
  const f = positionGeometry.y;
  const side = positionGeometry.z;
  const u = f.mul(source.w);
  const angle = beam.mul(2.094).add(clock.mul(5.39)).add(u.mul(12.7));
  const pulse = cos(u.mul(11.8).sub(clock.mul(19.8)).add(beam))
    .mul(0.5)
    .add(0.5)
    .pow(6);
  const x = sin(angle);
  const y = cos(angle);
  const dx = cos(side);
  const dy = sin(side);
  const r = sin(clock.mul(13).add(u.mul(27)))
    .mul(0.086)
    .add(0.153)
    .mul(sin(u.mul(Math.PI)).add(0.02));
  const tip = mix(source.xyz, hit.xyz, u)
    .add(vec3(r.mul(y), r.mul(x).add(u.mul(u.oneMinus()).mul(4.72)), 0))
    .add(vec3(dx, dy, dy.mul(-0.52)).mul(hit.w.mul(pulse.mul(0.028).add(0.021))));
  const width = trap.w.mul(pulse.mul(0.038).add(0.018)).mul(sin(f.mul(Math.PI)).max(0).sqrt());
  const s = trap.w
    .oneMinus()
    .mul(0.16)
    .add(0.315)
    .add(sin(angle.mul(3)).mul(0.026));
  const cuff = trap.xyz.add(vec3(s.mul(x), f.mul(1.21).add(0.1), s.mul(y))).add(vec3(dx, 0, dy).mul(width));
  m.positionNode = select(beam.lessThan(3), tip, cuff);
  m.colorNode = vec3(0.027, 0.33, 0.86)
    .add(vec3(0.32, 0.54, 0.31).mul(pulse))
    .toVarying();
  return m;
}

let mesh;
let rows;
export function prepareRays(limit, batch = scene) {
  const geo = template();
  rows = new InstanceRows(geo, limit, { aSource: 4, aHit: 4, aTrap: 4 });
  mesh = new T.Mesh(geo, material());
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  markLate(mesh);
  batch.add(mesh);
  finishRays();
}
export function bindRays(l, age, limit) {
  const head = ramp(-l.fly, 0, age);
  const life = l.connected ? head * (1 - ramp(1, 1.29, age)) : 0;
  const trap = ramp(0, 0.21, age) * (1 - ramp(1.36, 1.82, age));
  if (!life && !trap) return;
  if (!mesh) prepareRays(limit);
  const i = rows.take();
  if (i < 0) return;
  const a = rows.data;
  l.from.toArray(a, i);
  a[i + 3] = head;
  l.hit.toArray(a, i + 4);
  a[i + 7] = life;
  l.center.toArray(a, i + 8);
  a[i + 11] = trap;
}
export function finishRays() {
  if (mesh) rows.end(mesh);
}
