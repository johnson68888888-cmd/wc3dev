// The four-legged duty actors. Every leg is root, middle joint, ankle and paw; the paw is put on the ground first and
// the rest of the leg follows.
import { Quaternion, Vector3 } from 'three';
import { turn, vec } from './pose.mjs';
import { reweigh } from './rig.mjs';

const SIDES = [
  ['R', 1],
  ['L', -1],
];
const STILL = [0, 0, 0];
const STAND = {
  hip: STILL,
  hips: STILL,
  spine: STILL,
  chest: STILL,
  neck: STILL,
  head: STILL,
  jaw: STILL,
  tail: STILL,
  earR: STILL,
  earL: STILL,
  /** pitch, roll, rise of a tied load */
  load: STILL,
  /** ahead of its place, up, out, toes up (degrees), extra fold (degrees) */
  foreR: [0, 0, 0, 0, 0],
  foreL: [0, 0, 0, 0, 0],
  hindR: [0, 0, 0, 0, 0],
  hindL: [0, 0, 0, 0, 0],
  /** 1: the legs hang from the body instead of standing on the ground */
  loose: [0],
};
const TURNS = { hips: 'Hips', spine: 'Spine', chest: 'Chest', neck: 'Neck', head: 'Head', jaw: 'Jaw', tail: 'Tail1' };

/** `stance`: { fore, hind }, each [ahead, out, how far the toes reach past the paw joint]. */
export function prowl(pose, key, stance) {
  const k = { ...STAND, ...key };
  pose.reset();
  pose.shift[pose.id('Hips')].copy(vec(k.hip));
  for (const [name, bone] of Object.entries(TURNS)) if (pose.index.has(bone)) pose.bend(bone, k[name]);
  for (const [s, m] of SIDES) {
    if (pose.index.has(`Ear${s}`)) pose.bend(`Ear${s}`, [-k[`ear${s}`][0], k[`ear${s}`][1] * m, k[`ear${s}`][2] * m]);
    pose.bend(`Blade${s}`, [k[`fore${s}`][0] * -34, 0, 0]);
  }
  if (pose.index.has('Load')) {
    pose.bend('Load', [k.load[0], 0, k.load[1]]);
    pose.shift[pose.id('Load')].y = k.load[2];
  }
  pose.solve();
  let miss = 0;
  for (const [s, m] of SIDES) {
    const [fore, hind] = [k[`fore${s}`], k[`hind${s}`]];
    miss = Math.max(
      miss,
      leg(
        pose,
        'Chest',
        ['Arm', 'Fore', 'Wrist', 'Paw'].map((n) => n + s),
        fore,
        stance.fore,
        m,
        k.loose[0],
      ),
    );
    miss = Math.max(
      miss,
      leg(
        pose,
        'Hips',
        ['Thigh', 'Shin', 'Hock', 'Pad'].map((n) => n + s),
        hind,
        stance.hind,
        m,
        k.loose[0],
      ),
    );
  }
  return miss;
}

function leg(pose, body, [root, mid, ankle, paw], [ahead, up, out, toes, fold], [x, z, tip], m, loose) {
  const [a, b, c, d] = [root, mid, ankle, paw].map((n) => pose.rest(n));
  const tilt = turn([-ahead * 30 + up * 150 + fold, 0, 0]);
  const flat = turn([-toes, 0, 0]);
  const pivot = new Vector3(tip, -d.y, 0);
  const seat = pivot.clone().sub(pivot.clone().applyQuaternion(flat));
  const target = new Vector3(x + ahead, d.y + up, (z + out) * m).add(seat);
  const hang = new Quaternion().slerp(pose.facing(body), loose);
  target.lerp(pose.carry(body, target), loose);
  tilt.premultiply(hang);
  flat.premultiply(hang);
  const bulge = b.clone().sub(a);
  const line = c.clone().sub(a);
  bulge.addScaledVector(line, -bulge.dot(line) / line.lengthSq());
  const knee = target.clone().sub(d.clone().sub(c).applyQuaternion(tilt));
  const pole = bulge
    .clone()
    .setZ(0)
    .normalize()
    .add(new Vector3(0, 0, 0.18 * m))
    .applyQuaternion(hang);
  const miss = pose.reach([root, mid, ankle], knee, pole, bulge);
  pose.face(ankle, tilt);
  pose.face(paw, flat);
  return miss;
}

/** Below `height` only the legs carry anything, whatever the binder thought. */
export function plant(body, height) {
  const legs = new Set([...body.at].filter(([n]) => /^(Fore|Wrist|Paw|Shin|Hock|Pad)/.test(n)).map(([, i]) => i));
  reweigh(body, (p, w) => {
    if (p.y > height || ![...w.keys()].some((i) => legs.has(i))) return;
    for (const i of [...w.keys()]) if (!legs.has(i)) w.delete(i);
  });
}

/** Bones every four-legged actor has; `seat` names the art joint(s) of each. */
export const quadBones = (seat) => [
  ['Hips', null, ...seat.Hips],
  ['Spine', 'Hips', ...seat.Spine],
  ['Chest', 'Spine', ...seat.Chest],
  ['Neck', 'Chest', ...seat.Neck],
  ['Head', 'Neck', ...seat.Head],
  ['Tail1', 'Hips', ...seat.Tail1],
  ...SIDES.flatMap(([s]) => {
    const [blade, arm, fore, wrist, paw] = seat[`fore${s}`];
    const [thigh, shin, hock, pad] = seat[`hind${s}`];
    return [
      [`Blade${s}`, 'Chest', ...blade],
      [`Arm${s}`, `Blade${s}`, ...arm],
      [`Fore${s}`, `Arm${s}`, ...fore],
      [`Wrist${s}`, `Fore${s}`, ...wrist],
      [`Paw${s}`, `Wrist${s}`, ...paw],
      [`Thigh${s}`, 'Hips', ...thigh],
      [`Shin${s}`, `Thigh${s}`, ...shin],
      [`Hock${s}`, `Shin${s}`, ...hock],
      [`Pad${s}`, `Hock${s}`, ...pad],
    ];
  }),
];
