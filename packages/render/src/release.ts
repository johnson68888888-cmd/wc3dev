// Frees the renderer's per-object state of a subtree that left the scene for good (shared geometry / materials stay).
import type { Object3D } from 'three/webgpu';

/**
 * Dispatches `dispose` on every object under `root` (root included). WebGPURenderer keeps a render object per
 * (object, material, pass) with its own uniform buffers; it frees them on the object's `dispose` event, otherwise
 * only when the shared geometry or material is disposed, so views that drop meshes built from cached geometry
 * would leak GPU buffers, and the meshes themselves stay reachable through the geometry's listeners.
 * Call after removing the subtree; do not add it back afterwards (it would just rebuild its state).
 */
export function release(root: Object3D): void {
  root.traverse((o) => {
    o.dispatchEvent({ type: 'dispose' });
  });
}
