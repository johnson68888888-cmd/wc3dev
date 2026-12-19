// World matrices of the shown part of a scene only: hidden pools and stand-ins cost one check per frame.
import { Object3D } from 'three/webgpu';

const plain = Object3D.prototype.updateMatrixWorld;

/** Updates the object's own matrices; true when its children must follow. */
function place(o: Object3D, force: boolean): boolean {
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (!o.matrixWorldNeedsUpdate && !force) return false;
  o.matrixWorldNeedsUpdate = false;
  if (!o.matrixWorldAutoUpdate) return true;
  if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
  else o.matrixWorld.copy(o.matrix);
  return true;
}

/** three's `updateMatrixWorld` below `o`, without the hidden subtrees. A subtree shown again is recomputed in full. */
function updateShown(o: Object3D, force: boolean): void {
  const moved = place(o, force);
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i];
    if (!c.visible) c.matrixWorldNeedsUpdate ||= moved;
    else if (c.updateMatrixWorld === plain) updateShown(c, moved);
    else c.updateMatrixWorld(moved); // skinned meshes, cameras: their own extra matrices
  }
}

/**
 * Makes the renderer's per-frame matrix pass over `root` skip hidden subtrees (three walks them all, even rigs kept
 * ready for later). Code that reads a hidden object's `matrixWorld` calls `updateWorldMatrix` on it first.
 */
export function skipHiddenMatrices(root: Object3D): void {
  root.updateMatrixWorld = (force = false) => updateShown(root, force);
}
