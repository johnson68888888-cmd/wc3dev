// The canyon cliff mesh is a skin over generated terrain, never a separate obstacle.
import { modelLoader, opaque } from '@wc3dev/render';
import { materialColor, positionWorld } from 'three/tsl';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { NO_DRAW } from '../app/env.ts';
import { canyonUrl } from '../caldera/files.ts';
import { renderer, scene } from '../render/render.ts';
import { type CliffPlacement, canyonCliffPlacement } from './canyon-cliff.ts';
import { fitCliffSurface } from './cliff-seam.ts';
import { fogLight } from './fog-tex.ts';

interface CliffArt {
  root: T.Group;
  bounds: T.Box3;
}

async function openCliff(): Promise<CliffArt> {
  const files = modelLoader(async () => renderer, menuTurn);
  const [{ scene: root }] = await Promise.all([files.load(canyonUrl('cliff')), files.done()]);
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return;
    const mat = new T.MeshStandardNodeMaterial();
    T.MeshStandardMaterial.prototype.copy.call(mat, obj.material);
    mat.colorNode = opaque(materialColor.rgb.mul(fogLight(positionWorld.xz)));
    obj.material = mat;
    obj.castShadow = obj.receiveShadow = true;
  });
  const bounds = new T.Box3().setFromObject(root);
  return { root, bounds };
}

const mount = new T.Group();
mount.name = 'Iron Canyon terrain cliff';
let rock: Promise<CliffArt> | undefined;

export async function cliffBuild(): Promise<void> {
  mount.removeFromParent();
  mount.traverse((obj) => {
    if (obj instanceof T.Mesh) obj.geometry.dispose();
  });
  mount.clear();
  if (NO_DRAW) return;
  const face = canyonCliffPlacement();
  if (!face) return;
  rock ??= openCliff().catch((error) => {
    rock = undefined;
    throw error;
  });
  const { root: source, bounds } = await rock;
  const root = source.clone(true);
  fitCliffSurface(root, bounds, face);
  fitCliff(root, bounds, face);
  mount.add(root);
  scene.add(mount);
}

function fitCliff(root: T.Group, box: T.Box3, face: CliffPlacement): void {
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  root.scale.set(face.depth / size.x, face.rise / size.y, face.width / size.z);
  root.position.set(-center.x * root.scale.x, -box.min.y * root.scale.y, -center.z * root.scale.z);
  mount.rotation.y = Math.PI / 2;
  mount.position.set(face.x, face.y, face.z);
}
