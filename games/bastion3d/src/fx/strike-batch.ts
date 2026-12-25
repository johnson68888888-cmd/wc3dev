// Bounded world-space ribbons for simultaneous attacks. Adjacent cross-sections share vertices.
import { uploadFirst } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { scene } from '../render/render.ts';

import { lightSpirit, strokeMaterial } from './spirit-ink.ts';

export { strokeMaterial };
export type Ink = readonly [number, number, number];
// A forged edge can have a dark core or a sharp facet instead of the usual soft white centre.
type Stop = readonly [offset: number, r: number, g: number, b: number, opacity: number];
export type StrokeInk = Ink | readonly [Stop, Stop, Stop, Stop, Stop];
const max = 7168;
let pos = new T.BufferAttribute(new Float32Array(max * 5 * 3), 3);
let rgb = new T.BufferAttribute(new Float32Array(max * 5 * 4), 4);
let indices = new T.BufferAttribute(new Uint16Array(max * 24), 1);
const geo = new T.BufferGeometry();
geo.setAttribute('position', pos);
geo.setAttribute('color', rgb);
// for installSpirit: a later attribute would compile the shader again
geo.setAttribute('joints', new T.BufferAttribute(new Float32Array(max * 5 * 4), 4));
geo.setIndex(indices);
let fixed = 0;
let show = false;
// Static vertices follow dynamic ones. Static indices precede dynamic ones, so either draw starts at a single offset.
export function installSpirit(xyz: Float32Array, rgba: Float32Array, joints: Float32Array, faces: number[]): void {
  const base = max * 5;
  fixed = faces.length;
  pos = new T.BufferAttribute(new Float32Array(base * 3 + xyz.length), 3);
  rgb = new T.BufferAttribute(new Float32Array(base * 4 + rgba.length), 4);
  indices = new T.BufferAttribute(new Uint32Array(fixed + max * 24), 1);
  const skin = new Float32Array(base * 4 + joints.length);
  skin.set(joints, base * 4);
  geo.setAttribute('joints', new T.BufferAttribute(skin, 4));
  pos.array.set(xyz, base * 3);
  rgb.array.set(rgba, base * 4);
  for (let i = 0; i < fixed; i++) indices.setX(i, faces[i] + base);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', rgb);
  geo.setIndex(indices);
}
export function showSpirit(strength: number, time: number, sword: number): void {
  lightSpirit(strength, time, sword);
  show = true;
}
const mesh = new T.Mesh(geo, strokeMaterial());
mesh.frustumCulled = false;
mesh.visible = false;
mesh.name = 'Siege strokes';
mesh.renderOrder = 2;
scene.add(mesh);
let rows = 0;
let used = 0;
const sides = [-1, -0.25, 0, 0.25, 1];
const intensity = [0, 0.79, 1, 0.79, 0];

export function ribbonPoint(
  first: boolean,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  c: StrokeInk,
  alpha: number,
): void {
  if (rows >= max) return;
  const base = rows++ * 5;
  for (let j = 0; j < 5; j++) {
    const v = base + j;
    const f = c.length === 5 ? c[j][0] : sides[j];
    pos.setXYZ(v, x + dx * f, y + dy * f, z + dz * f);
    if (c.length === 5) {
      const band = c[j];
      rgb.setXYZW(v, band[1], band[2], band[3], Math.min(1, alpha * band[4]));
    } else {
      const hot = j === 2 ? 1 : 0;
      rgb.setXYZW(v, c[0] + hot * 1.55, c[1] + hot * 1.15, c[2] + hot * 0.85, Math.min(1, alpha * intensity[j]));
    }
    if (first || j === 4) continue;
    indices.setXYZ(fixed + used, v - 5, v, v + 1);
    indices.setXYZ(fixed + used + 3, v + 1, v - 4, v - 5);
    used += 6;
  }
}
export function flushStrikes(): void {
  const count = show ? fixed : 0;
  show = false;
  mesh.visible = used + count > 0;
  if (!mesh.visible) return;
  geo.setDrawRange(fixed - count, used + count);
  uploadFirst(pos, rows * 15);
  uploadFirst(rgb, rows * 20);
  indices.clearUpdateRanges();
  indices.addUpdateRange(fixed, used);
  indices.needsUpdate = true;
  rows = used = 0;
}
