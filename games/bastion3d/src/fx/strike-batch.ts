// World-space ribbons for simultaneous attacks. Guardian indices lead the same draw.
import type { RibbonColor, RibbonInk } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { scene } from '../render/render.ts';
import { lightSpirit, ribbons, strokeMaterial } from './spirit-ink.ts';

export { strokeMaterial };
export type Ink = RibbonColor;
export type StrokeInk = RibbonInk;
const geo = new T.BufferGeometry();
ribbons.layout(geo);
let fixed = 0;
let show = false;
export function installSpirit(xyz: Float32Array, rgba: Float32Array, joints: Float32Array, faces: number[]): void {
  fixed = faces.length;
  ribbons.layout(geo, xyz, rgba, joints, faces);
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
  ribbons.point(first, x, y, z, dx, dy, dz, c, alpha);
}
export function flushStrikes(): void {
  const count = show ? fixed : 0;
  show = false;
  const used = ribbons.flush();
  mesh.visible = used + count > 0;
  if (mesh.visible) geo.setDrawRange(fixed - count, used + count);
}
