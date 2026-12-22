// One instanced batch per socket ornament, independent of the number of units in the horde.
import { showInstances } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { prop } from '../render/prop.ts';
import { scene } from '../render/render.ts';
import { ornamentMesh, type SteelLook } from './relic-material.ts';

const offset = new T.Matrix4();
const euler = new T.Euler();
const scale = new T.Vector3();
function ornament(key: string, look: SteelLook) {
  const piece = prop(key, 1);
  piece.geo.rotateY(-Math.PI / 2);
  const mesh = ornamentMesh(piece, 32, look);
  mesh.name = key;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  showInstances(mesh, 0);
  scene.add(mesh);
  return { mesh, count: 0 };
}
const relics = {
  blade: ornament('bloodBlade', { tint: 0x7d3c44, metal: 0.9, rough: 0.62, blood: 1 }),
  plume: ornament('goldFeather', { tint: 0xffffff, glow: 0x8a5410, metal: 0.56, rough: 0.6 }),
  seal: ornament('oathCrystal', { tint: 0xffffff, glow: 0x7855e7, metal: 0.56, rough: 0.5 }),
};
const batches = Object.values(relics);
export type Relic = keyof typeof relics;
export function placeRelic(
  key: Relic,
  anchor: T.Matrix4,
  x: number,
  y: number,
  z: number,
  length: number,
  twist: number,
  lean: number,
): void {
  const b = relics[key];
  if (length < 0.001 || b.count >= b.mesh.instanceMatrix.count) return;
  offset
    .makeRotationFromEuler(euler.set(lean, 0, twist, 'ZXY'))
    .scale(scale.setScalar(length))
    .setPosition(x, y, z);
  b.mesh.setMatrixAt(b.count++, offset.premultiply(anchor));
}
export function flushRelics(): void {
  for (const b of batches) {
    showInstances(b.mesh, b.count);
    b.count = 0;
  }
}
