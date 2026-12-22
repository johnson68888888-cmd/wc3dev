// Three twisting strands reach the target before the snare closes around it.

import * as T from 'three/webgpu';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { air, halo, illuminate, motes, nose, pathDir, spot, tmp, travel } from './fort-air.mjs';
import { ramp } from './fort-motion.mjs';
import { clock } from './works-air.mjs';

const sides = 5;
const steps = 64;
export function bindRays(line) {
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(steps * 6 * sides * 3), 3);
  const tint = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const faces = [];
  for (let beam = 0; beam < 6; beam++)
    for (let i = 1; i < steps; i++)
      for (let j = 0; j < sides; j++) {
        const a = (beam * steps + i) * sides;
        const b = a + j;
        const c = a + ((j + 1) % sides);
        faces.push(b, c, c - sides, b, c - sides, b - sides);
      }
  geo.setAttribute('position', pos);
  geo.setAttribute('color', tint);
  geo.setIndex(faces);
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.material.forceSinglePass = true;
  line.add(mesh);
  return (l, t, age, from, to) => {
    const head = ramp(-l.fly, 0, age);
    const end = l.connected ? ramp(1, 1.29, age) : 1;
    const life = head * (1 - end);
    mesh.visible = life > 0 || (age >= 0 && age < 1.82);
    if (!mesh.visible) return;
    const trap = ramp(0, 0.21, age) * (1 - ramp(1.36, 1.82, age));
    worldStrands(l, t, from, to, head, life, trap, pos, tint);
  };
}
function worldStrands(l, t, from, to, head, life, trap, pos, tint) {
  let off = 0;
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < steps; j++) {
      const f = j / (steps - 1);
      const u = f * head;
      const angle = 2.094 * i + t * 5.39 + u * 12.7;
      const pulse = (0.5 + 0.5 * Math.cos(u * 11.8 - t * 19.8 + i)) ** 6;
      let w;
      if (i < 3) {
        travel(tmp, from, to, u, 1.18);
        const r = (0.153 + 0.086 * Math.sin(t * 13 + u * 27)) * (0.02 + Math.sin(u * Math.PI));
        tmp.x += r * Math.cos(angle);
        tmp.y += r * Math.sin(angle);
        w = life * (0.021 + 0.028 * pulse);
      } else {
        const r = 0.315 + 0.16 * (1 - trap) + 0.026 * Math.sin(angle * 3);
        tmp.set(l.center.x + r * Math.sin(angle), l.center.y + 0.1 + f * 1.21, l.center.z + r * Math.cos(angle));
        w = trap * (0.018 + 0.038 * pulse) * Math.sin(f * Math.PI) ** 0.5;
      }
      off = ring(i, w, pulse, pos, tint, off);
    }
  pos.needsUpdate = tint.needsUpdate = true;
}
function ring(i, w, pulse, pos, tint, start) {
  let off = start;
  for (let s = 0; s < sides; s++) {
    const a = (s * 6.283185) / sides;
    const dx = Math.cos(a) * w;
    const dy = Math.sin(a) * w;
    pos.setXYZ(off, tmp.x + dx, tmp.y + (i < 3 ? dy : 0), tmp.z + (i < 3 ? -0.52 * dy : dy));
    tint.setXYZ(off, 0.027 + 0.32 * pulse, 0.33 + 0.54 * pulse, 0.86 + 0.31 * pulse);
    off++;
  }
  return off;
}
function chargeCore(l, t) {
  nose.copy(l.from);
  const time = clock.value;
  const charge = ramp(-1.08, -0.26, t) * (1 - ramp(0.08, 0.31, t));
  l.cords(l, time, t, nose, l.hit);
  if (l.connected && charge > 0) {
    halo(nose, l.hue, charge * 0.83, 2.08);
    for (let i = 0; i < (l.low ? 4 : 11); i++) {
      const u = (i * 0.618 + time * 1.31) % 1;
      const a = i * 2.38 + u * 2.67;
      const r = 0.94 * (1 - u);
      pathDir.set(Math.cos(a), 0.38 * Math.sin(2 * a), Math.sin(a)).normalize();
      spot.copy(nose).addScaledVector(pathDir, r);
      air.soul
        .tint(0.072, 0.7, 1.2)
        .along(spot.x, spot.y, spot.z, 0.142, 0.57, pathDir, i, charge * Math.sin(u * Math.PI));
    }
  }
}
export function bindShot(l, t) {
  chargeCore(l, t);
  if (!l.connected && t < 0) {
    travel(spot, l.from, l.hit, 1 + t / l.fly, 1.18);
    halo(spot, l.hue, 1.1, 0.76);
  }
  const time = clock.value;
  if (t < 0 || t > 2.15) return;
  const power = ramp(-0.23, 0.005, t) * (1 - ramp(0.93, 1.82, t));
  const f = Math.exp(-Math.abs(t) * 12);
  if (l.connected && t < 1.29)
    for (let j = 0; j < (l.low ? 6 : 14); j++) {
      const u = (time * 1.03 + j * 0.618) % 1;
      travel(spot, nose, l.hit, u, 1.18);
      halo(spot, l.hue, 0.151 * power, 0.68);
    }
  illuminate(l, l.hit, 2.5 * power + 4 * f);
  halo(l.hit, l.hue, 1.12 * f + 0.18 * power, 1.51);
  motes(l.hit, 42, t, l.hue, 3.15, 2.14);
  for (let i = 0; i < (l.low ? 5 : 13); i++) {
    const a = i * 2.4 + time * 1.22;
    const r = 0.32 + dice(i, 4) * 0.34;
    const x = l.center.x + Math.sin(a) * r;
    const z = l.center.z + Math.cos(a) * r;
    const y = groundY(x, z);
    const u = (i * 0.564 + time * 0.79) % 1;
    air.soul.tint(0.018, 0.36, 0.9).face(x, y + 0.44 + u * 0.58, z, 0.21, 0.91, i, power * Math.sin(u * Math.PI));
    air.smoke.tint(0.14, 0.43, 0.64).face(x, y + 0.1 + 0.18 * u, z, 1, 0.66, i, 1 - power * 0.71);
  }
}
