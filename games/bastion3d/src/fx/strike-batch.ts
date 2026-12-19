// Bounded world-space ribbons for simultaneous attacks. Adjacent cross-sections share vertices.
import { uploadFirst } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { scene } from '../render/render.ts';
import { groundY } from '../world/heights.ts';

import { lightSpirit, strokeMaterial } from './spirit-ink.ts';

export { strokeMaterial };
export type Ink = readonly [number, number, number];
// A forged edge can have a dark core or a sharp facet instead of the usual soft white centre.
type Stop = readonly [offset: number, r: number, g: number, b: number, opacity: number];
export type StrokeInk = Ink | readonly [Stop, Stop, Stop, Stop, Stop];
const max = 7168;
let pos = new T.BufferAttribute(new Float32Array(max * 5 * 3), 3).setUsage(T.DynamicDrawUsage);
let rgb = new T.BufferAttribute(new Float32Array(max * 5 * 4), 4).setUsage(T.DynamicDrawUsage);
let indices = new T.BufferAttribute(new Uint16Array(max * 24), 1).setUsage(T.DynamicDrawUsage);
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
  pos = new T.BufferAttribute(new Float32Array(base * 3 + xyz.length), 3).setUsage(T.DynamicDrawUsage);
  rgb = new T.BufferAttribute(new Float32Array(base * 4 + rgba.length), 4).setUsage(T.DynamicDrawUsage);
  indices = new T.BufferAttribute(new Uint32Array(fixed + max * 24), 1).setUsage(T.DynamicDrawUsage);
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

// Tapered shard reaching from radius r to radius end along angle a.
export function shard(
  x: number,
  z: number,
  a: number,
  r: number,
  end: number,
  h: number,
  top: number,
  w: number,
  c: Ink,
  alpha: number,
): void {
  const dx = Math.sin(a);
  const dz = Math.cos(a);
  const ox = x + r * dx;
  const oz = z + r * dz;
  const ex = x + end * dx;
  const ez = z + end * dz;
  const y0 = groundY(ox, oz) + h;
  const y1 = groundY(ex, ez) + top;
  ribbonPoint(true, ox, y0, oz, dz * w, 0, -dx * w, c, alpha);
  ribbonPoint(
    false,
    ox + (ex - ox) * 0.32,
    y0 + (y1 - y0) * 0.36,
    oz + (ez - oz) * 0.32,
    dz * w * 0.66,
    w * 0.32,
    -dx * w * 0.66,
    c,
    alpha,
  );
  ribbonPoint(false, ex, y1, ez, 0, 0, 0, c, alpha * 0.42);
}

export function talon(x: number, z: number, yaw: number, size: number, c: Ink, alpha: number): void {
  for (let j = -1; j <= 1; j++) {
    for (let i = 0; i <= 16; i++) {
      const t = i / 16 - 0.5;
      const u = t * 1.55 * size;
      const v = (0.25 - 1.6 * t * t) * size;
      const px = x + Math.cos(yaw) * u + Math.sin(yaw) * v;
      const pz = z - Math.sin(yaw) * u + Math.cos(yaw) * v;
      const width = (1 - 4 * t * t) * 0.117 * size;
      ribbonPoint(i === 0, px, groundY(px, pz) + 1.1 + size * (j * 0.15 - t * 0.91), pz, 0, width, 0, c, alpha);
    }
  }
}
