// The calamities' own metres (lens.ts) on the graphics card, and the panes in which they are drawn: what lies in one
// pane is seen through one lens. The material of a thing asks for the lens of the pane it hangs in, so things of any
// scale share their shaders.
import { positionWorld, uniform, vec2, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { cornerHeight } from '../world/corner-tex.ts';
import { type Lens, ownX, ownZ, through } from './lens.ts';

/** Everything in it hangs in `group`; `glass` is its lens as the shaders read it: x, k, z. */
export class Pane {
  readonly group = new T.Group();
  readonly glass = new T.Vector3(0, 1, 0);
  constructor(...things: T.Object3D[]) {
    PANES.set(this.group, this.glass);
    this.group.add(...things);
  }
}
const PANES = new WeakMap<T.Object3D, T.Vector3>();
const PLAIN = new T.Vector3(0, 1, 0);
/** The glass a thing is seen through; found once. */
function glassOf(o: T.Object3D | null): T.Vector3 {
  if (!o) return PLAIN;
  let glass = PANES.get(o);
  if (!glass) {
    glass = glassOf(o.parent);
    if (glass !== PLAIN) PANES.set(o, glass);
  }
  return glass;
}
const lens = uniform(new T.Vector3(0, 1, 0)).onObjectUpdate((frame) => glassOf(frame.object ?? null));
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
/** Runs `draw` with the panes and the eye in the metres of `glass`, and puts both back into the world. */
export function throughLens(own: Lens, panes: readonly Pane[], draw: () => void): void {
  const { k, x, z } = own;
  for (const { group, glass } of panes) {
    glass.set(x, k, z);
    group.position.set(0, 0, 0);
    group.scale.setScalar(1);
    group.updateMatrix();
    settle(group, 2);
  }
  seen.copy(camera.position);
  through(own, () => {
    camera.position.set(ownX(seen.x), seen.y / k, ownZ(seen.z));
    camera.updateMatrixWorld();
    draw();
  });
  camera.position.copy(seen);
  camera.updateMatrixWorld();
  for (const { group } of panes) {
    group.position.set(x * (1 - k), 0, z * (1 - k));
    group.scale.setScalar(k);
  }
}
