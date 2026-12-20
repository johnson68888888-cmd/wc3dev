// The canyon cliff mesh is a skin over generated terrain, never a separate obstacle.
import { modelLoader, opaque } from '@wc3dev/render';
import { materialColor, positionWorld } from 'three/tsl';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { NO_DRAW } from '../app/env.ts';
import { canyonUrl } from '../caldera/files.ts';
import { renderer, scene } from '../render/render.ts';
import { type CliffPlacement, canyonCliffPlacement } from './canyon-cliff.ts';
import { fogLight } from './fog-tex.ts';

async function openCliff(): Promise<T.Group> {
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
  return root;
}

const mount = new T.Group();
mount.name = 'Iron Canyon terrain cliff';
let rock: Promise<T.Group> | undefined;

export async function cliffBuild(): Promise<void> {
  mount.removeFromParent();
  if (NO_DRAW) return;
  const face = canyonCliffPlacement();
  if (!face) return;
  rock ??= openCliff().catch((error) => {
    rock = undefined;
    throw error;
  });
  const root = await rock;
  root.removeFromParent();
  fitCliff(root, face);
  mount.add(root);
  scene.add(mount);
}

function fitCliff(root: T.Group, face: CliffPlacement): void {
  root.position.set(0, 0, 0);
  root.scale.setScalar(1);
  const box = new T.Box3().setFromObject(root);
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  root.scale.set(face.depth / size.x, face.rise / size.y, face.width / size.z);
  root.position.set(-center.x * root.scale.x, -box.min.y * root.scale.y, -center.z * root.scale.z);
  mount.rotation.y = Math.PI / 2;
  mount.position.set(face.x, face.y, face.z);
}
