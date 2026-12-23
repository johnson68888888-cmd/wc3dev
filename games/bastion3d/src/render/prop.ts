// Shared Tripo props: decode quantized attributes once, then fit each intact mesh at its scene anchor.
import { worldGeometry } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { modelFiles } from './gltf.ts';

const files = import.meta.glob<string>(
  [
    '../assets/ground/*.glb',
    '../assets/missiles/*.glb',
    '../assets/camps/*.glb',
    '../assets/sites/*.glb',
    '../assets/relics/*.glb',
  ],
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
);
export type Piece = { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial };
/** The one mesh of a model file, centred, its size as modelled. `from`: a loader still open. */
export async function unpack(url: string, from: Pick<typeof modelFiles, 'load'> = modelFiles): Promise<Piece> {
  const { scene } = await from.load(url);
  await menuTurn();
  scene.updateMatrixWorld(true);
  const mesh = scene.getObjectByProperty('isMesh', true);
  if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial))
    throw Error('Invalid prop mesh');
  const geo = worldGeometry(mesh, { position: 3, normal: 3, uv: 2 });
  geo.center();
  return { geo, mat: mesh.material };
}
const parts = new Map<string, Piece>();
if (BUILDING_ASSETS)
  await Promise.all(
    Object.entries(files).map(async ([file, url]) => {
      const name = file.slice(file.lastIndexOf('/') + 1, -4);
      parts.set(name, await unpack(url));
    }),
  );

/** Fit by longest edge with uniform scale. Grounded props stand on y=0. */
export function prop(name: string, size: number, grounded = false): Piece {
  const src = parts.get(name);
  if (!src) {
    if (BUILDING_ASSETS) throw Error(`Missing prop ${name}`);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    return { geo, mat: new THREE.MeshStandardMaterial() };
  }
  const geo = src.geo.clone();
  geo.computeBoundingBox();
  const span = geo.boundingBox?.getSize(new THREE.Vector3()) ?? new THREE.Vector3();
  const scale = size / Math.max(span.x, span.y, span.z);
  geo.scale(scale, scale, scale);
  if (grounded) geo.translate(0, (span.y * scale) / 2, 0);
  return { geo, mat: src.mat };
}
