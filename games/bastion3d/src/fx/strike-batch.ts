// Bounded world-space ribbons for simultaneous attacks. Adjacent cross-sections share vertices.
import { TAU } from '@wc3dev/core';
import { uploadFirst } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { scene } from '../render/render.ts';
import { groundY } from '../world/heights.ts';

export type Ink = readonly [number, number, number];
const max = 7168;
const pos = new T.BufferAttribute(new Float32Array(max * 5 * 3), 3).setUsage(T.DynamicDrawUsage);
const rgb = new T.BufferAttribute(new Float32Array(max * 5 * 4), 4).setUsage(T.DynamicDrawUsage);
const indices = new T.BufferAttribute(new Uint16Array(max * 24), 1).setUsage(T.DynamicDrawUsage);
const geo = new T.BufferGeometry();
geo.setAttribute('position', pos);
geo.setAttribute('color', rgb);
geo.setIndex(indices);
export function strokeMaterial(): T.MeshBasicNodeMaterial {
  const mat = new T.MeshBasicNodeMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  mat.forceSinglePass = true;
  return mat;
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

export function ribbonPoint(
  first: boolean,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  c: Ink,
  alpha: number,
): void {
  if (rows >= max) return;
  const base = rows++ * 5;
  for (let j = 0; j < 5; j++) {
    const v = base + j;
    const f = sides[j];
    pos.setXYZ(v, x + dx * f, y + dy * f, z + dz * f);
    const hot = j === 2 ? 1 : 0;
    rgb.setXYZW(
      v,
      c[0] + hot * 1.55,
      c[1] + hot * 1.15,
      c[2] + hot * 0.85,
      Math.min(1, alpha * (hot ? 1 : j === 0 || j === 4 ? 0 : 0.79)),
    );
    if (first || j === 4) continue;
    indices.setXYZ(used, v - 5, v, v + 1);
    indices.setXYZ(used + 3, v + 1, v - 4, v - 5);
    used += 6;
  }
}
export function flushStrikes(): void {
  mesh.visible = used > 0;
  if (!used) return;
  geo.setDrawRange(0, used);
  uploadFirst(pos, rows * 15);
  uploadFirst(rgb, rows * 20);
  uploadFirst(indices, used);
  rows = used = 0;
}

export function band(
  x: number,
  z: number,
  r: number,
  w: number,
  c: Ink,
  alpha: number,
  angle = 0,
  span = TAU,
  height = 0.13,
): void {
  const steps = Math.max(6, Math.ceil(span * (r > 4 ? 15 : 9)));
  for (let i = 0; i <= steps; i++) {
    const a = angle + (i * span) / steps;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const px = x + dx * r;
    const pz = z + dz * r;
    ribbonPoint(i === 0, px, groundY(px, pz) + height, pz, w * dx, 0, w * dz, c, alpha);
  }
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
