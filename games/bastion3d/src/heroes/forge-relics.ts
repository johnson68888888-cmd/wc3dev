// One instanced batch per socket ornament, independent of the number of units in the horde.
import { showInstances } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { type Piece, prop } from '../render/prop.ts';
import { scene } from '../render/render.ts';
import { bloodSteel } from './blood-steel.ts';

const offset = new T.Matrix4();
const euler = new T.Euler();
const scale = new T.Vector3();
const lit =
  (emissive: number) =>
  ({ mat }: Piece): T.Material =>
    new T.MeshStandardNodeMaterial({ map: mat.map, emissive, metalness: 0.56, roughness: 0.32 });
function ornament(key: string, surface: (p: Piece) => T.Material) {
  const piece = prop(key, 1);
  piece.geo.rotateY(-Math.PI / 2);
  const mesh = new T.InstancedMesh(piece.geo, surface(piece), 32);
  mesh.name = key;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  showInstances(mesh, 0);
  scene.add(mesh);
  return { mesh, count: 0 };
}
const relics = {
  blade: ornament('bloodBlade', bloodSteel),
  plume: ornament('goldFeather', lit(0x8a5410)),
  seal: ornament('oathCrystal', lit(0x7855e7)),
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
