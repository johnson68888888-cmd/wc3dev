// The calamities' own metres (lens.ts) on the graphics card, and the frame in which they are drawn.
import { positionWorld, uniform, vec2, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { cornerHeight } from '../world/corner-tex.ts';
import { LENS, ownX, ownZ } from './lens.ts';

const lens = uniform(new T.Vector3(0, 1, 0));
/** Where a fragment lies, in the calamity's own metres. */
export const ownPosition: T.Node<'vec3'> = positionWorld
  .sub(vec3(lens.x, 0, lens.z))
  .div(lens.y)
  .add(vec3(lens.x, 0, lens.z));
/** The ground under a point of its own. */
export function floorHeight(at: T.Node<'vec2'>): T.Node<'float'> {
  const middle = vec2(lens.x, lens.z);
  return cornerHeight(at.sub(middle).mul(lens.y).add(middle)).div(lens.y);
}
const seen = new T.Vector3();
/** The groups of this frame stand where the lens is off; what hangs on their bones is placed by them. */
function settle(o: T.Object3D, deep: number): void {
  o.updateWorldMatrix(false, false);
  if (deep) for (const c of o.children) if (c instanceof T.Group) settle(c, deep - 1);
}
/** Runs `draw` with `group` and the eye in the calamity's own metres, and puts both back into the world. */
export function throughLens(group: T.Object3D, draw: () => void): void {
  const { k, x, z } = LENS;
  lens.value.set(x, k, z);
  group.position.set(0, 0, 0);
  group.scale.setScalar(1);
  group.updateMatrix();
  settle(group, 2);
  seen.copy(camera.position);
  camera.position.set(ownX(seen.x), seen.y / k, ownZ(seen.z));
  camera.updateMatrixWorld();
  draw();
  camera.position.copy(seen);
  camera.updateMatrixWorld();
  group.position.set(x * (1 - k), 0, z * (1 - k));
  group.scale.setScalar(k);
}
