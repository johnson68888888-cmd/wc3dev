// Rally flags: each selected training building shows a flag at its rally point (a followed soldier: where it stands)
// and a dashed line to it, only while selected.
import { setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { UNIT_VIEW } from '../data/view-units.ts';
import { scene } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import type { Building } from './buildings.ts';
import { rallyTarget } from './train.ts';

const R = UNIT_VIEW.rally;

/** Pole (two crossed quads) and a pennant at its top, both double-sided. */
function flagGeo(): THREE.BufferGeometry {
  const p = 0.04;
  const top = R.h;
  const v = [
    ...[-p, 0, 0, p, 0, 0, p, top, 0, -p, 0, 0, p, top, 0, -p, top, 0],
    ...[0, 0, -p, 0, 0, p, 0, top, p, 0, 0, -p, 0, top, p, 0, top, -p],
    ...[0, top, 0, R.w, top - R.w * 0.35, 0, 0, top - R.w * 0.7, 0],
  ];
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
}

const flags = new THREE.InstancedMesh(
  flagGeo(),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(...R.color), side: THREE.DoubleSide, fog: false }),
  R.max,
);
flags.frustumCulled = false;
flags.renderOrder = 2;
showInstances(flags, 0);
scene.add(flags);

const pos = new Float32Array(R.segs * 6);
const attr = new THREE.BufferAttribute(pos, 3);
const lineMat = new THREE.LineBasicNodeMaterial({
  transparent: true,
  opacity: R.opacity,
  depthWrite: false,
  fog: false,
});
lineMat.color.setRGB(...R.color);
const geo = new THREE.BufferGeometry().setAttribute('position', attr);
const line = new THREE.LineSegments(geo, lineMat);
line.frustumCulled = false;
line.renderOrder = 2;
// hidden until a building with a rally point is selected (warmUp still compiles it)
line.visible = false;
scene.add(line);

let ln = 0;

/** Dashes from (x0, z0) to (x1, z1), clipped to the segment budget. */
function dashes(x0: number, z0: number, x1: number, z1: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const step = R.dash + R.gap;
  for (let d = 0; d < len && ln < R.segs; d += step) {
    const a = d / len;
    const b = Math.min(len, d + R.dash) / len;
    const k = ln++ * 6;
    const ax = x0 + (x1 - x0) * a;
    const az = z0 + (z1 - z0) * a;
    const bx = x0 + (x1 - x0) * b;
    const bz = z0 + (z1 - z0) * b;
    pos[k] = ax;
    pos[k + 1] = groundY(ax, az) + R.y;
    pos[k + 2] = az;
    pos[k + 3] = bx;
    pos[k + 4] = groundY(bx, bz) + R.y;
    pos[k + 5] = bz;
  }
}

let flagN = 0;

function flagOne(b: Building): void {
  if (!b.alive || !b.done || !b.def.trains || flagN >= R.max) return;
  const t = rallyTarget(b);
  if (!t) return;
  setInstance(flags, flagN++, t[0], groundY(t[0], t[1]), t[1]);
  dashes(b.x, b.z, t[0], t[1]);
}

/** Per frame: the flag and dashed line of each selected training building that has a rally point. */
export function rallyFlags(selected: ReadonlySet<Building>): void {
  ln = 0;
  flagN = 0;
  if (selected.size) selected.forEach(flagOne);
  showInstances(flags, flagN);
  line.visible = ln > 0;
  geo.setDrawRange(0, ln * 2);
  uploadFirst(attr, ln * 6);
}
