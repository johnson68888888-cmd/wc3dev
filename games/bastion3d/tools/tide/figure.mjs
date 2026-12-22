// The court's upright bodies: joints read off the delivered meshes (file units, the right side at +z), turned into the
// duty actors' skeleton, and the hand that helps the other one hold a haft.
import { Quaternion, Vector3 } from 'three';
import { act, bipedBones, gripOf } from '../duty/biped.mjs';
import { frame, turn } from '../duty/pose.mjs';

const TRUNK = { Hip: 0, Waist: 0, Spine01: 0, Spine02: 0, NeckTwist01: 0, Head: 0 };
const DIGITS = ['Index', 'Mid', 'Ring', 'Pinky', 'Thumb'];

/** `trunk` and `side` name joints as the art does. The left side mirrors the right about z = `mid`. */
export function heads(trunk, side, mid = 0) {
  const all = new Map();
  for (const k of Object.keys(TRUNK)) all.set(k, trunk[k]);
  const put = (name, [x, y, z]) => {
    all.set(`R_${name}`, [x, y, z]);
    all.set(`L_${name}`, [x, y, 2 * mid - z]);
  };
  for (const [name, at] of Object.entries(side)) {
    if (!DIGITS.includes(name)) put(name, at);
    // a finger lists its three joints and its tip
    else for (const [i, p] of at.slice(0, 3).entries()) put(`${name}${i + 1}`, p);
  }
  return all;
}

/** Scales a body's own places like `settle` scales its skin. */
export function placer(body) {
  const { scale, low } = body;
  const to = ([x, y, z]) => [x * scale, (y - low) * scale, z * scale];
  return Object.assign(to, { scale, vector: (p) => new Vector3(...to(p)) });
}

export function figureBones(body, joints, extra = []) {
  const to = placer(body);
  const at = new Map([...joints].map(([k, p]) => [k, to(p)]));
  return [
    ...bipedBones(at).flatMap(([name, parent, seat]) => {
      const head = Array.isArray(seat) ? seat : at.get(seat);
      return head ? [[name, parent, head]] : [];
    }),
    ...extra.map(([name, parent, head]) => [name, parent, to(head)]),
  ];
}

/** Skin thickness of a figure's bones from the few that differ between builds, in file units. */
export function figureSkin(body, t, tips) {
  const { scale } = body;
  const to = placer(body);
  const skin = {};
  const add = (name, r, tail) => {
    skin[name] = [r * scale, tail && to.vector(tail)];
  };
  const fingers = (s, flip) => {
    for (const f of DIGITS)
      for (const k of [1, 2, 3])
        add(`${f}${k}${s}`, t.finger * (f === 'Thumb' ? 1.15 : 1), k === 3 ? flip(tips[f]) : undefined);
  };
  const legs = (s, flip) => {
    add(`Thigh${s}`, t.thigh, flip(tips.knee));
    add(`Calf${s}`, t.calf, flip(tips.ankle));
    add(`Foot${s}`, t.foot, flip(tips.ball));
    add(`Toe${s}`, t.toe, flip(tips.toe));
  };
  add('Hips', t.hips);
  add('Waist', t.waist);
  add('Spine', t.spine);
  add('Chest', t.chest, tips.neck);
  add('Neck', t.neck);
  add('Head', t.head, tips.crown);
  for (const [s, m] of [
    ['R', 1],
    ['L', -1],
  ]) {
    const flip = ([x, y, z]) => (m > 0 ? [x, y, z] : [x, y, 2 * (tips.mid ?? 0) - z]);
    if (t.clav) add(`Clav${s}`, t.clav);
    add(`Arm${s}`, t.arm);
    add(`Fore${s}`, t.fore, flip(tips.wrist));
    add(`Hand${s}`, t.hand, flip(tips.palm));
    fingers(s, flip);
    if (t.thigh) legs(s, flip);
  }
  return skin;
}
/** Finger tips and joint ends out of the same table the joints come from. */
export const tipsOf = (trunk, side, more) => ({
  neck: trunk.NeckTwist01,
  wrist: side.Hand,
  palm: side.Mid[0],
  knee: side.Calf,
  ankle: side.Foot,
  ball: side.ToeBase,
  ...Object.fromEntries(DIGITS.map((f) => [f, side[f][3]])),
  ...more,
});

const Y = new Vector3(0, 1, 0);
/** The left hand takes the haft the right one holds, `down` metres below it (above when negative), `u` of the way from
 *  where its own key has it. Returns how far it stays from there. */
function clasp(pose, grip, other, down, u) {
  if (u <= 0) return 0;
  const free = { at: pose.at('HandL').clone(), q: pose.facing('HandL').clone() };
  const right = pose.facing('HandR');
  const way = grip.along.clone().applyQuaternion(right);
  const held = pose.at('HandR').clone().add(grip.seat.clone().applyQuaternion(right)).addScaledVector(way, -down);
  const shoulder = pose.at('ArmL').clone();
  let wrist = held.clone();
  const q = new Quaternion();
  for (let i = 0; i < 4; i++) {
    const elbow = i ? pose.at('ForeL') : shoulder;
    const reach = wrist.clone().sub(elbow);
    q.copy(frame(other.along, other.strike, way, reach));
    wrist = held.clone().sub(other.seat.clone().applyQuaternion(q));
    const pole = Y.clone()
      .multiplyScalar(-0.5)
      .add(new Vector3(-0.7, 0, -0.9).applyQuaternion(pose.facing('Chest')));
    pose.reach(['ArmL', 'ForeL', 'HandL'], wrist, pole, new Vector3(-1, 0, 0));
  }
  if (u < 1) {
    wrist = free.at.lerp(wrist, u);
    q.copy(free.q.slerp(q, u));
    pose.reach(['ArmL', 'ForeL', 'HandL'], wrist, new Vector3(-0.7, -0.5, -0.9), new Vector3(-1, 0, 0));
  }
  pose.face('HandL', q);
  return pose.at('HandL').distanceTo(wrist);
}

/** The trunk's turn, the way `act` builds it. */
function trunk({ hips, waist, chest }) {
  const half = turn(chest.map((x) => x / 2));
  return turn(hips).multiply(turn(waist)).multiply(half).multiply(half);
}
/** A figure's pose from a key. `aim` points the haft in the actor's own axes (ahead, up, right) however he twists.
 * `both`: [share of the way, metres below the right hand] puts the left hand on the haft;
 *  every other name that is a bone turns that bone. */
export function figureAct(pose, key, grip) {
  const haft = key.aim ? new Vector3(...key.aim).applyQuaternion(trunk(key).invert()).toArray() : key.haft;
  let miss = act(pose, { ...key, haft }, grip?.right);
  for (const [name, turn] of Object.entries(key)) if (pose.index.has(name)) pose.bend(name, turn);
  pose.solve();
  if (key.both && grip) miss = Math.max(miss, clasp(pose, grip.right, grip.left, key.both[1], key.both[0]));
  return miss;
}
export const figureGrip = (pose, tool) => ({
  right: gripOf(pose, 'R', tool.thick),
  left: gripOf(pose, 'L', tool.thick),
});
