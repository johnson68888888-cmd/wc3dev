// The motion-captured crowd body that lends its skeleton, weights and clips. Everything is given facing +X, in metres.
import { AnimationMixer, Matrix4, Quaternion, SkinnedMesh, Vector3 } from 'three';
import { loadTestRig } from '../../src/units/rig-fixture.ts';

const FPS = 60;
/** From the crowd's +Z to the legion's +X. */
const TURN = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);

/** The donor's joints under the names the pose tools use. */
const NAMES = {
  Pelvis: 'Hips',
  Spine: 'Waist',
  Spine1: 'Spine',
  Chest: 'Chest',
  Neck: 'Neck',
  Head: 'Head',
  ...Object.fromEntries(
    [
      ['Left', 'L'],
      ['Right', 'R'],
    ].flatMap(([side, s]) => [
      [`${side}Shoulder`, `Clav${s}`],
      [`${side}Arm`, `Arm${s}`],
      [`${side}ForeArm`, `Fore${s}`],
      [`Wrist${s}`, `Hand${s}`],
      ...[1, 2, 3].map((k) => [`${side}HandIndex${k}`, `Index${k}${s}`]),
      [`${side}HandThumb2`, `Thumb2${s}`],
      [`${side}UpLeg`, `Thigh${s}`],
      [`${side}Leg`, `Calf${s}`],
      [`Foot${s}`, `Foot${s}`],
      [`${side}ToeBase`, `Toe${s}`],
    ]),
  ),
};
/** `_PART` of loose equipment merged into the crowd's mesh. */
const GEAR = 6;

export async function donor(name) {
  const { scene, animations } = await loadTestRig(name);
  let mesh;
  scene.traverse((o) => {
    if (o instanceof SkinnedMesh || o.isSkinnedMesh) mesh = o;
  });
  const { bones, boneInverses } = mesh.skeleton;
  const bind = boneInverses.map((m) => new Matrix4().copy(m).invert());
  const rest = bind.map((m) => new Quaternion().setFromRotationMatrix(m));
  const g = mesh.geometry;
  const flat = (a, n) => Float32Array.from({ length: a.count * n }, (_, i) => a.getComponent((i / n) | 0, i % n));
  const position = flat(g.attributes.position, 3);
  const p = new Vector3();
  for (let i = 0; i < position.length; i += 3) p.fromArray(position, i).applyQuaternion(TURN).toArray(position, i);
  const part = g.attributes._part;
  const gear = (v) => Math.round(part.getX(v)) === GEAR;
  const index = [...g.index.array];
  const faces = Array.from({ length: index.length / 3 }, (_, i) => index.slice(i * 3, i * 3 + 3));
  return {
    bones: bones.map((b, i) => ({
      name: NAMES[b.name],
      parent: bones.indexOf(b.parent),
      head: new Vector3().setFromMatrixPosition(bind[i]).applyQuaternion(TURN),
    })),
    position,
    joints: flat(g.attributes.skinIndex, 4),
    weights: flat(g.attributes.skinWeight, 4),
    faces: faces.filter(([v]) => !gear(v)),
    gear: faces.filter(([v]) => gear(v)),
    clip: (wanted) =>
      sample(
        scene,
        bones,
        rest,
        animations.find((a) => a.name === wanted),
      ),
  };
}

/** A clip as turns of each bone from its rest, in the actor's own axes, and the hips' place. */
function sample(scene, bones, rest, clip) {
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const frames = Math.round(clip.duration * FPS);
  const back = TURN.clone().invert();
  const poses = [];
  for (let f = 0; f <= frames; f++) {
    mixer.setTime(Math.min((f / frames) * clip.duration, clip.duration - 1e-5));
    scene.updateMatrixWorld(true);
    const facing = bones.map((b, i) =>
      TURN.clone().multiply(b.getWorldQuaternion(new Quaternion())).multiply(rest[i].clone().invert()).multiply(back),
    );
    poses.push({ facing, hips: bones[0].getWorldPosition(new Vector3()).applyQuaternion(TURN) });
  }
  mixer.stopAllAction();
  return { seconds: clip.duration, frames, poses };
}
