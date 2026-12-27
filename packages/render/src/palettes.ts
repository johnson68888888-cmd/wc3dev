// SkeletonUtils.clone makes one skeleton per mesh. Body, equipment and coarse shadow can still refer
// to the very same ordered bones and inverse binds. Rejoin only those copies within a single clone.
import type { Object3D, Skeleton, SkinnedMesh } from 'three/webgpu';

function samePose(a: Skeleton, b: Skeleton): boolean {
  if (a.bones.length !== b.bones.length) return false;
  for (let i = 0; i < a.bones.length; i++) {
    if (a.bones[i] !== b.bones[i] || a.boneInverses[i] !== b.boneInverses[i]) return false;
  }
  return true;
}

/** Prepare a fresh clone before rendering. Pad short rigs for a common shader size. Bone transforms
 * still belong to the clone and bind matrices remain per mesh, even when the palette is shared. */
export function sharePalettes(root: Object3D, minJoints: number): void {
  const poses: Skeleton[] = [];
  root.traverse((o) => {
    const mesh = o as SkinnedMesh;
    const s = mesh.skeleton;
    if (!s?.bones.length) return;
    if (s.bones.length < minJoints) {
      s.boneInverses = s.boneInverses.slice();
      while (s.bones.length < minJoints) {
        s.bones.push(s.bones[0]);
        s.boneInverses.push(s.boneInverses[0]);
      }
    }
    for (const prior of poses) {
      if (!samePose(prior, s)) continue;
      mesh.skeleton = prior;
      return;
    }
    s.init();
    poses.push(s);
  });
}
