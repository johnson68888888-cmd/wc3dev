// A boss on the bench, in metres: +X is the way out of the temple, the ground is at zero, the origin stands under the
// middle of its throne, cage, cocoon or lair. The delivered bones all rest unrotated.
import { Quaternion, Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { Pose } from '../duty/pose.mjs';

const { NodeIO } = req('@gltf-transform/core');

export async function readActor(file, height) {
  const root = (await new NodeIO().read(file)).getRoot();
  const nodes = root.listSkins()[0].listJoints();
  const prim = root.listMeshes()[0].listPrimitives()[0];
  const get = (name) => Float32Array.from(prim.getAttribute(name).getArray());
  const position = get('POSITION');
  const joints = prim.getAttribute('JOINTS_0').getArray();
  const weight = prim.getAttribute('WEIGHTS_0');
  const weights = new Float32Array(joints.length);
  for (let v = 0; v < weight.getCount(); v++) weights.set(weight.getElement(v, []), v * 4);
  let top = 0;
  for (let i = 1; i < position.length; i += 3) top = Math.max(top, position[i]);
  const scale = height / top;
  for (let i = 0; i < position.length; i++) position[i] *= scale;
  const bones = nodes.map((n) => ({
    name: n.getName(),
    parent: nodes.findIndex((p) => p.listChildren().includes(n)),
    head: new Vector3(...n.getWorldTranslation()).multiplyScalar(scale),
  }));
  const at = new Map(bones.map((b, i) => [b.name, i]));
  return { bones, at, position, joints, weights, scale, idle: idleOf(root, bones, at, scale) };
}

/** The first frame of the live idle: where every entrance ends. */
function idleOf(root, bones, at, scale) {
  const q = bones.map(() => new Quaternion());
  const shift = new Vector3();
  const clip = root.listAnimations().find((a) => a.getName() === 'Idle');
  for (const c of clip.listChannels()) {
    const i = at.get(c.getTargetNode().getName());
    const v = c.getSampler().getOutput().getElement(0, []);
    if (c.getTargetPath() === 'rotation') q[i].fromArray(v);
    else shift.fromArray(v).multiplyScalar(scale).sub(bones[i].head);
  }
  return { q, shift };
}

/** The idle stance, `ahead` metres out of the temple. */
export function idlePose(body, ahead = 0) {
  const pose = new Pose(body);
  pose.q.forEach((q, i) => void q.copy(body.idle.q[i]));
  pose.shift[0].copy(body.idle.shift);
  pose.shift[0].x += ahead;
  pose.solve();
  return pose;
}

/** Draws the posed body towards the idle stance by `k`. */
export function towards(pose, idle, k) {
  if (k <= 0) return;
  pose.q.forEach((q, i) => void q.slerp(idle.q[i], k));
  pose.shift[0].lerp(idle.shift[0], k);
  pose.solve();
}
