// Carry a heavy beam parallel to the charge. The two hands follow the wood, independently of the feet.
import * as T from 'three';
import { sample } from '../../../experiments/godot-siege/baker.mjs';
import { separate } from './limbs.mjs';

const v = (...a) => new T.Vector3(...a);
const q = () => new T.Quaternion();
const up = v(0, 1, 0);
const point = (b) => b.getWorldPosition(v());
const turn = (a, r) => q().setFromAxisAngle(a, r);
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
const clips = ['Walk', 'Attack', 'Die', 'Idle'];

function aim(bone, world) {
  bone.quaternion.copy(bone.parent.getWorldQuaternion(q()).invert()).multiply(world);
  bone.updateWorldMatrix(true, true);
}

function span(a, b) {
  return q().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
}

// Solve the elbow on its circle around the shoulder-wrist line. Both elbows stay on the body side of the beam.
export function elbow(a, wrist, pole, upper, lower) {
  const reach = wrist.clone().sub(a);
  const length = reach.length();
  reach.normalize();
  const along = Math.min(upper, (length * length + upper * upper - lower * lower) / (2 * length));
  const radius = Math.sqrt(Math.max(0, upper * upper - along * along));
  pole.addScaledVector(reach, -pole.dot(reach)).normalize();
  return a.clone().addScaledVector(reach, along).addScaledVector(pole, radius);
}

function brace(bones, rest, beam, sign, { release, draw }) {
  const i = sign === 1 ? 13 : 25;
  const [arm] = bones.slice(i, i + 3);
  const shoulder = point(arm);
  const grip = v(0.168, sign === 1 ? -0.3 : -0.296, 0.268 * sign).applyMatrix4(beam.matrixWorld);
  // Clear the belly as the beam drops. Each arm opens on its own side before rejoining the fall.
  if (release) {
    const free = sign === 1 ? v(0.32, -0.45, 0.265) : v(-0.38, -0.49, -0.13);
    grip.lerp(shoulder.clone().add(free), smooth(release, 0, 0.48));
  }
  const relax = smooth(release, 0.4, 1);
  const upper = rest[i + 1].p.clone().sub(rest[i].p);
  const lower = rest[i + 2].p.clone().sub(rest[i + 1].p);
  const pole = v(0.25, -1, sign * 0.63 + (sign === 1 ? 1.49 * draw : 0));
  if (sign === 1) pole.lerp(v(1, -0.92, -0.35), smooth(release, 0.16, 0.47));
  const bent = elbow(shoulder, grip, pole, upper.length(), lower.length());
  const set = (j, delta) => {
    const b = bones[j];
    const original = b.quaternion.clone();
    aim(b, delta.multiply(rest[j].q));
    if (relax) b.quaternion.slerp(original, relax);
  };
  set(i, span(upper, bent.clone().sub(shoulder)));
  set(i + 1, span(lower, grip.clone().sub(bent)));
  // In bind space the fingers point down and the palms face one another.
  const x = v(0, -sign, 0);
  const y = v(1, 0, 0);
  const palm = q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  set(
    i + 2,
    beam.quaternion
      .clone()
      .multiply(palm)
      .slerp(q(), smooth(release, 0.04, 0.55)),
  );
  for (let k = 3; k <= 8; k++) {
    const joint = bones[i + k];
    const turnIn = k < 6 ? turn(v(0, 0, 1), -sign * 0.195) : k === 6 ? turn(v(0, 0, 1), sign * 0.52) : q();
    const local = rest[i + (k === 6 ? 2 : k - 1)].q
      .clone()
      .invert()
      .multiply(turnIn)
      .multiply(rest[i + k].q);
    joint.quaternion.slerp(local, 1 - release);
  }
}

function load(clip, t) {
  const fall = clip === 'Die' ? t : 0;
  const walk = clip === 'Walk' ? Math.sin(2 * Math.PI * t) : 0;
  const blow = clip === 'Attack' ? t : 0;
  const draw = smooth(blow, 0, 0.32) - smooth(blow, 0.32, 0.54);
  const hit = smooth(blow, 0.34, 0.55) - smooth(blow, 0.57, 0.94);
  return { walk, draw, hit, fall, release: smooth(fall, 0, 0.41) };
}

function carry(bones, beam, move) {
  const { walk, draw, hit, fall, release } = move;
  const line = point(bones[13]).sub(point(bones[25]));
  const yaw = Math.atan2(line.z, line.x) - 1.31 + 0.04 * walk;
  for (const i of [9, 10, 11, 22]) {
    const delta = turn(up, yaw * (i === 22 ? -0.88 : 1 / 3) * (1 - release));
    aim(bones[i], delta.multiply(bones[i].getWorldQuaternion(q())));
  }
  const middle = point(bones[13]).lerp(point(bones[25]), 0.5);
  beam.position
    .copy(middle)
    .add(
      v(
        -0.527 - 0.025 * draw - 0.056 * hit * draw,
        -0.153 + 0.063 * hit + 0.124 * draw + 0.012 * Math.abs(walk),
        -0.017 + 0.162 * hit - 0.118 * draw,
      ),
    );
  beam.rotation.set(0.058 - 0.13 * hit + 0.036 * walk + 0.04 * draw, 0.052 + 0.055 * walk, 0);
  if (fall) {
    const drop = T.MathUtils.clamp((fall - 0.015) / 0.48, 0, 1);
    const roll = smooth(fall, 0.03, 0.8);
    const bounce = Math.sin(Math.PI * T.MathUtils.clamp((fall - 0.495) / 0.22, 0, 1));
    const y = 1.354 - 1.117 * drop * drop + 0.054 * bounce;
    beam.position.lerp(v(-0.66 - 0.431 * roll, y, 0.18 + 0.194 * roll), smooth(fall, 0, 0.09));
    beam.rotation.set(0.058 + 0.19 * Math.sin(drop * Math.PI) - 0.03 * drop, 0.052 + 0.37 * roll, 1.48 * roll);
  }
  beam.updateMatrixWorld(true);
}

// The lead foot stays planted. Drive the shoulders and load together around the hips into the line of the target.
function drive(bones, beam, { hit, draw, release }) {
  const pivot = point(bones[0]);
  const rotation = turn(up, (0.168 + 0.373 * hit - 0.147 * draw) * (1 - release));
  aim(bones[9], rotation.clone().multiply(bones[9].getWorldQuaternion(q())));
  beam.position.sub(pivot).applyQuaternion(rotation).add(pivot);
  beam.quaternion.premultiply(rotation);
  aim(bones[22], turn(up, -0.4 * hit).multiply(bones[22].getWorldQuaternion(q())));
  beam.updateMatrixWorld(true);
}

export function play(m, beam, capture) {
  const cb = separate('ram', m, capture);
  const { skeleton, geometry } = m.parts[0];
  skeleton.pose();
  m.scene.updateMatrixWorld(true);
  const bones = skeleton.bones;
  const rest = bones.map((b) => ({ p: point(b), q: b.getWorldQuaternion(q()) }));
  const lengths = Object.fromEntries(m.animations.map((c) => [c.name, c.duration]));
  let saved;
  sample(
    m,
    clips,
    20,
    (i) => {
      if (i >= 48 && i < 60) {
        const { position, skinIndex } = geometry.attributes;
        const p = v();
        let floor = Number.POSITIVE_INFINITY;
        for (let k = 0; k < position.count; k++)
          if (skinIndex.getX(k) === bones.length - 1)
            floor = Math.min(floor, p.fromBufferAttribute(position, k).applyMatrix4(beam.matrixWorld).y);
        const bounce = Math.sin(Math.PI * T.MathUtils.clamp(((i - 40) / 19 - 0.485) / 0.22, 0, 1));
        beam.position.y += Math.max(0, 0.055 * bounce - floor);
        beam.updateMatrixWorld(true);
      }
      cb(i);
      for (const [index, b] of bones.entries()) b.quaternion.copy(saved[index]);
    },
    (name, time) => {
      saved = bones.map((b) => b.quaternion.clone());
      m.scene.position.setScalar(0);
      m.scene.updateMatrixWorld(true);
      const move = load(name, time / lengths[name]);
      carry(bones, beam, move);
      for (const sign of [1, -1]) brace(bones, rest, beam, sign, move);
      drive(bones, beam, move);
    },
  );
}
