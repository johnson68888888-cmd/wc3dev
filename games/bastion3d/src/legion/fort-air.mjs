// Bounded shared air, acid and rock batches. The first tower prepares them ahead of impact.

import { markLate, showInstances } from '@wc3dev/render';
import { smoothstep, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { airInk } from '../fx/air-ink.ts';
import { faceCamera } from '../fx/cards.ts';
import { dice } from '../fx/dice.ts';
import { liquidFacing, Melt } from '../fx/melt.ts';
import { prop } from '../render/prop.ts';
import { scene } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import { ramp } from './fort-motion.mjs';
import { clock } from './works-air.mjs';

const V = (...v) => new T.Vector3(...v);

const spot = V();
const pathDir = V();
const nose = V();
const tmp = V();
const turn = new T.Object3D();
let air;
let acid;
let rubble;
let nRock;
export function prepareAir(batch = scene) {
  const makeAir = airInk(clock);
  air = {
    fire: makeAir('flame', 80, 5),
    dust: makeAir('dust', 84, 4),
    smoke: makeAir('mist', 194, 5),
    light: makeAir('halo', 144, 6),
    bolt: makeAir('spark', 342, 8),
    soul: makeAir('wisp', 102, 7),
  };
  acid = new Melt(clock, 6, 570, (heat, flow, fine) => {
    const { up, edge } = liquidFacing();
    const n = heat.mul(0.55).add(flow.mul(0.42)).add(fine.mul(0.1)).add(up.mul(0.19));
    const b = smoothstep(0.17, 0.97, n);
    return vec3(0.012, 0.054, 0.009)
      .add(vec3(0.17, 0.49, 0.011).mul(b))
      .add(vec3(0.74, 0.9, 0.074).mul(b.pow(7)))
      .add(vec3(0.41, 0.67, 0.075).mul(edge.pow(3)));
  });
  batch.add(acid.group);
  for (const layer of Object.values(air)) {
    markLate(layer.mesh);
    batch.add(layer.mesh);
  }
  const stone = prop('pebble', 1);
  rubble = new T.InstancedMesh(stone.geo, stone.mat, 112);
  rubble.frustumCulled = false;
  showInstances(rubble, 0);
  batch.add(rubble);
}
function beginShots() {
  if (!air) prepareAir();
  nRock = 0;
  faceCamera();
}
function endShots() {
  for (const layer of Object.values(air)) layer.end();
  acid.end();
  showInstances(rubble, nRock);
  nRock = 0;
}
function halo(p, hue, amount, w) {
  if (amount <= 0) return;
  air.light.tint(hue[0] * amount, hue[1] * amount, hue[2] * amount).face(p.x, p.y, p.z, w, w, 4, 0);
}
function motes(p, n, t, color, speed, fall) {
  if (t < 0 || t > 0.84) return;
  for (let i = 0; i < n; i++) {
    const life = 0.18 + dice(i, 6) * 0.59;
    const q = t / life;
    if (q > 1) continue;
    const a = dice(i, 4) * 6.28;
    const r = speed * (0.21 + 0.79 * dice(i, 7));
    pathDir.set(Math.cos(a) * r, (dice(i, 9) - 0.22) * speed, Math.sin(a) * r);
    spot.copy(p).addScaledVector(pathDir, t);
    spot.y -= fall * t * t;
    if (spot.y < groundY(spot.x, spot.z)) continue;
    pathDir.y -= 2 * fall * t;
    pathDir.normalize();
    const f = 1 - q;
    air.bolt
      .tint(color[0] * f, color[1] * f, color[2] * f)
      .along(spot.x, spot.y, spot.z, 0.024 + dice(i, 2) * 0.048, 0.09 + f * 0.32, pathDir, i, q);
  }
}
function scatter(l, age) {
  if (age < 0 || age > 1.7) return;
  const n = 30 / (l.low ? 2 : 1);
  for (let i = 0; i < n; i++) {
    const angle = 6.28 * dice(i, 11);
    const rad = (0.57 + dice(i, 13) * 2.15) * 1.35;
    const h = 0.37;
    const vy = 1.3 + 4.9 * dice(i, 12);
    const g = 10.2;
    const flight = (vy + Math.sqrt(vy * vy + 4 * g * h)) / (2 * g);
    const v = Math.min(age, flight);
    const x = l.center.x + Math.sin(angle) * v * rad;
    const z = l.center.z + Math.cos(angle) * v * rad;
    const size = 0.078 + 0.27 * dice(i, 17) ** 3;
    const y = groundY(x, z) + Math.max(0, h + vy * v - g * v * v) + size * 0.076;
    turn.position.set(x, y, z);
    turn.rotation.set(v * 12 + angle, v * 8 + 13 * dice(i, 15), v * 14);
    const s = size * (1 - ramp(flight + 0.05, flight + 0.35, age));
    if (s <= 0) continue;
    turn.scale.set(s, s * 0.63, s * 0.73);
    turn.updateMatrix();
    if (nRock < rubble.instanceMatrix.count) rubble.setMatrixAt(nRock++, turn.matrix);
  }
}

function illuminate(l, p, power) {
  l.light.position.copy(p);
  l.light.intensity = power;
}
function travel(out, from, to, t, arc) {
  out.lerpVectors(from, to, t);
  out.y += 4 * arc * t * (1 - t);
  return out;
}

export { acid, air, beginShots, endShots, halo, illuminate, motes, nose, pathDir, scatter, spot, tmp, travel, V };
