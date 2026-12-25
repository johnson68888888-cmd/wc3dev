// The two-legged duty actors: their shared skeleton, and one place that turns a list of plain numbers into a pose.
import { MathUtils, Quaternion, Vector3 } from 'three';
import { frame, turn, vec } from './pose.mjs';

const FINGERS = ['Index', 'Mid', 'Ring', 'Pinky', 'Thumb'];
const SIDES = [
  ['R', 1],
  ['L', -1],
];

export function bipedBones(heads) {
  const between = (a, b, u) => heads.get(a).map((x, k) => x + (heads.get(b)[k] - x) * u);
  const bones = [
    ['Hips', null, 'Hip', 'BoneRoot', 'Pelvis'],
    ['Waist', 'Hips', 'Waist'],
    ['Spine', 'Waist', 'Spine01'],
    ['Chest', 'Spine', 'Spine02'],
    ['Neck', 'Chest', 'NeckTwist01', 'NeckTwist02'],
    ['Head', 'Neck', 'Head', 'FacialBone', 'R_Eye', 'L_Eye'],
  ];
  for (const [s] of SIDES) {
    bones.push(
      [`Clav${s}`, 'Chest', `${s}_Clavicle`],
      [`Arm${s}`, `Clav${s}`, `${s}_Upperarm`, `${s}_UpperarmTwist01`, `${s}_UpperarmTwist02`],
      [`Fore${s}`, `Arm${s}`, `${s}_Forearm`, `${s}_ElbowShareBone`],
      [
        `Twist${s}`,
        `Fore${s}`,
        between(`${s}_Forearm`, `${s}_Hand`, 0.5),
        `${s}_ForearmTwist01`,
        `${s}_ForearmTwist02`,
      ],
      [`Hand${s}`, `Fore${s}`, `${s}_Hand`],
    );
    for (const f of FINGERS)
      for (const k of [1, 2, 3]) bones.push([`${f}${k}${s}`, k > 1 ? `${f}${k - 1}${s}` : `Hand${s}`, `${s}_${f}${k}`]);
    bones.push(
      [`Thigh${s}`, 'Hips', `${s}_Thigh`, `${s}_ThighTwist01`, `${s}_ThighTwist02`],
      [`Calf${s}`, `Thigh${s}`, `${s}_Calf`, `${s}_CalfTwist01`, `${s}_CalfTwist02`, `${s}_KneeShareBone`],
      [`Foot${s}`, `Calf${s}`, `${s}_Foot`],
      [`Toe${s}`, `Foot${s}`, `${s}_ToeBase`],
    );
  }
  return bones;
}

/** Hands over the lower forearm to the twist bones, so that a rolling wrist wrings the whole forearm a little. */
export function wring(body, w, p) {
  for (const [s] of SIDES) {
    const fore = body.at.get(`Fore${s}`);
    const x = w.get(fore);
    if (!x) continue;
    const a = body.bones[fore].head;
    const ab = body.bones[body.at.get(`Hand${s}`)].head.clone().sub(a);
    const u = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq()));
    const twist = body.at.get(`Twist${s}`);
    w.set(fore, x * (1 - u));
    w.set(twist, (w.get(twist) ?? 0) + x * u);
  }
}

/** How a haft lies in the resting hand: its middle, its direction (towards the thumb) and the side that strikes. */
export function gripOf(pose, side, thick) {
  const hand = pose.rest(`Hand${side}`);
  const at = (n) => pose.rest(`${n}${side}`).clone().sub(hand);
  const along = at('Index1').sub(at('Pinky1')).normalize();
  const reach = at('Mid1');
  const palm = along.clone().cross(reach).normalize();
  if (palm.z * (side === 'R' ? 1 : -1) > 0) palm.negate();
  const strike = reach.clone().addScaledVector(along, -reach.dot(along)).normalize();
  return { seat: reach.clone().multiplyScalar(0.92).addScaledVector(palm, thick), along, strike, palm };
}

/** Values every key may leave out. Lengths in metres, angles in degrees; for hands and feet the last number of a place
 *  is outwards, away from the body. */
const STAND = {
  hip: [0, 0, 0],
  hips: [0, 0, 0],
  waist: [0, 0, 0],
  chest: [0, 0, 0],
  neck: [0, 0, 0],
  head: [0, 0, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  /** hand from its shoulder: ahead, up, out */
  handR: [0.1, -0.5, 0.12],
  handL: [0.1, -0.5, 0.12],
  poleR: [-0.8, -0.35, 0.5],
  poleL: [-0.8, -0.35, 0.5],
  /** where the haft points, in the chest's axes: ahead, up, out */
  haft: [0.8, 0.4, 0.3],
  wristL: [0, 0, 0],
  curlL: [0.35],
  curlR: [1],
  /** ahead, up, out, toes up (degrees), toes out (degrees) */
  footR: [0, 0, 0, 0, 0],
  footL: [0, 0, 0, 0, 0],
  kneeR: [0],
  kneeL: [0],
};
const sided = (v, m) => new Vector3(v[0], v[1], v[2] * m);

/** Puts the actor into the pose `key` describes. `grip` (gripOf) makes the right hand follow the haft. */
export function act(pose, key, grip) {
  const k = { ...STAND, ...key };
  pose.reset();
  pose.shift[pose.id('Hips')].copy(vec(k.hip));
  pose.bend('Hips', k.hips);
  pose.bend('Waist', k.waist);
  const half = k.chest.map((x) => x / 2);
  pose.bend('Spine', half);
  pose.bend('Chest', half);
  pose.bend('Neck', k.neck);
  pose.bend('Head', k.head);
  for (const [s, m] of SIDES) {
    const [up, ahead] = k[`clav${s}`];
    pose.bend(`Clav${s}`, [0, ahead * m, -up * m]);
  }
  pose.solve();
  let miss = 0;
  for (const [s, m] of SIDES) {
    if (pose.index.has(`Thigh${s}`)) miss = Math.max(miss, leg(pose, s, m, k[`foot${s}`], k[`knee${s}`][0]));
    miss = Math.max(miss, arm(pose, s, m, k, s === 'R' ? grip : undefined));
  }
  return miss;
}

/** The sole's turning points, from the ankle. */
function sole(pose, s) {
  const ankle = pose.rest(`Foot${s}`);
  const toe = pose.rest(`Toe${s}`);
  const way = toe.clone().sub(ankle).setY(0);
  const heel = way.clone().multiplyScalar(-0.75);
  return { heel: heel.setY(-ankle.y), ball: toe.clone().sub(ankle).setY(-ankle.y), way: way.normalize() };
}

function leg(pose, s, m, [ahead, up, out, toes, yaw], knee) {
  const { heel, ball, way } = sole(pose, s);
  const side = way.clone().cross(new Vector3(0, 1, 0));
  // toes up rolls over the heel, heel up rolls over the ball, whose toes stay flat
  const q = new Quaternion().setFromAxisAngle(side, (toes * Math.PI) / 180);
  q.premultiply(turn([0, -yaw * m, 0]));
  const spin = turn([0, -yaw * m, 0]);
  const pivot = toes > 0 ? heel : ball;
  const seat = pivot.clone().applyQuaternion(spin).sub(pivot.clone().applyQuaternion(q));
  const target = pose
    .rest(`Foot${s}`)
    .clone()
    .add(sided([ahead, up, out], m))
    .add(seat);
  const bones = [`Thigh${s}`, `Calf${s}`, `Foot${s}`];
  const pole = way.clone().applyQuaternion(turn([0, -(yaw + knee) * m, 0]));
  const miss = pose.reach(bones, target, pole, way);
  pose.face(`Foot${s}`, q);
  if (toes < 0) pose.bend(`Toe${s}`, [0, 0, 0]);
  if (toes < 0) pose.face(`Toe${s}`, spin.clone().slerp(q, up > 0.02 ? Math.min(1, up * 8) : 0));
  pose.solve();
  return miss;
}

const twistAbout = (q, axis) => {
  const d = axis.x * q.x + axis.y * q.y + axis.z * q.z;
  const out = new Quaternion(axis.x * d, axis.y * d, axis.z * d, q.w);
  return out.lengthSq() < 1e-9 ? out.identity() : out.normalize();
};

function arm(pose, s, m, k, grip) {
  const chest = pose.facing('Chest');
  const shoulder = pose.at(`Arm${s}`);
  const target = sided(k[`hand${s}`], m).applyQuaternion(chest).add(shoulder);
  const pole = sided(k[`pole${s}`], m).applyQuaternion(chest);
  const bones = [`Arm${s}`, `Fore${s}`, `Hand${s}`];
  const [a, b, c] = bones.map((n) => pose.rest(n));
  const line = c.clone().sub(a);
  const bulge = b.clone().sub(a);
  bulge.addScaledVector(line, -bulge.dot(line) / line.lengthSq());
  const reach = c.clone().sub(b).normalize();
  let miss = pose.reach(bones, target, pole, bulge);
  if (grip) {
    const haft = sided(k.haft, m).applyQuaternion(chest).normalize();
    const seize = () => {
      const forearm = reach.clone().applyQuaternion(pose.facing(`Fore${s}`));
      pose.face(`Hand${s}`, frame(grip.along, grip.strike, within(haft, forearm), forearm));
      const q = twistAbout(pose.q[pose.id(`Hand${s}`)], reach);
      return (2 * Math.atan2(reach.dot(q), q.w) * 180) / Math.PI;
    };
    // the elbow swings out of the way when the forearm would be wrung further than it can be: the average of all
    // elbow places, the comfortable ones counting most, so that it glides from one to the next
    const line = target.clone().sub(shoulder).normalize();
    const swing = (deg) => pose.reach(bones, target, pole.clone().applyAxisAngle(line, MathUtils.degToRad(deg)), bulge);
    let sum = 0;
    let roll = 0;
    for (let deg = -70; deg <= 70; deg += 10) {
      swing(deg);
      const w = Math.abs(MathUtils.euclideanModulo(seize() + 180, 360) - 180);
      const ease = Math.exp(-((Math.max(0, w - 55) / 22) ** 2) - (deg / 45) ** 2);
      sum += ease;
      roll += deg * ease;
    }
    miss = swing(sum > 1e-9 ? roll / sum : 0);
    seize();
  } else {
    pose.bend(`Hand${s}`, [k.wristL[0], k.wristL[1] * m, k.wristL[2] * m]);
    pose.solve();
  }
  const wrung = twistAbout(pose.q[pose.id(`Hand${s}`)], reach);
  pose.wrung = Math.max(pose.wrung ?? 0, (wrung.angleTo(new Quaternion()) * 180) / Math.PI);
  pose.q[pose.id(`Twist${s}`)].copy(wrung);
  curl(pose, s, m, k[`curl${s}`][0]);
  pose.solve();
  return miss;
}

/** A fist holds a haft across the forearm: between 48° and 118° from it, whatever a key asks for. */
function within(haft, forearm) {
  const asked = haft.angleTo(forearm);
  const [least, most] = [(48 * Math.PI) / 180, (118 * Math.PI) / 180];
  if (asked > least && asked < most) return haft;
  const axis = forearm.clone().cross(haft).normalize();
  return forearm.clone().applyAxisAngle(axis, asked < least ? least : most);
}

function curl(pose, s, m, how) {
  if (!pose.index.has(`Mid1${s}`)) {
    mitten(pose, s, m, how);
    return;
  }
  const axis = pose
    .rest(`Index1${s}`)
    .clone()
    .sub(pose.rest(`Pinky1${s}`))
    .normalize();
  const by = (deg) => new Quaternion().setFromAxisAngle(axis, ((deg * Math.PI) / 180) * m * how);
  for (const f of FINGERS) {
    if (f === 'Thumb') continue;
    [58, 78, 46].forEach((deg, i) => {
      pose.q[pose.id(`${f}${i + 1}${s}`)].copy(by(deg));
    });
  }
  const across = pose
    .rest(`Mid1${s}`)
    .clone()
    .sub(pose.rest(`Hand${s}`))
    .normalize();
  const thumb = (deg) => new Quaternion().setFromAxisAngle(across, ((deg * Math.PI) / 180) * m * how);
  [18, 26, 22].forEach((deg, i) => {
    pose.q[pose.id(`Thumb${i + 1}${s}`)].copy(thumb(deg));
  });
}

/** A hand whose fingers share one chain closes towards the thigh it hangs beside. */
function mitten(pose, s, m, how) {
  const line = pose
    .rest(`Index2${s}`)
    .clone()
    .sub(pose.rest(`Hand${s}`));
  const axis = line.cross(new Vector3(0, 0, -m)).normalize();
  [40, 45, 35].forEach((deg, i) => {
    pose.q[pose.id(`Index${i + 1}${s}`)].setFromAxisAngle(axis, ((deg * Math.PI) / 180) * how);
  });
}

/** One foot of a walk at phase `u` (0: it lands): place along the way, lift, and pitch. Planted, it moves back exactly
 *  as fast as the ground passes. */
export function tread(u, { stride, duty, lift, land = 16, push = 34 }) {
  const reach = stride * duty;
  const s = u - Math.floor(u);
  if (s < duty) {
    const v = s / duty;
    const heel = Math.max(0, 1 - v / 0.16);
    const off = Math.max(0, (v - 0.62) / 0.38);
    return [reach * (0.5 - v), 0, land * heel * heel - push * off * off];
  }
  const w = (s - duty) / (1 - duty);
  const m = -stride * (1 - duty);
  const h = w * w * (3 - 2 * w);
  const x = -reach / 2 + reach * h + m * (w * (1 - w) ** 2 - w * w * (1 - w));
  const pitch = -push * (1 - w) ** 2 * (1 + 0.4 * w) + land * w * w;
  return [x, lift * Math.sin(Math.PI * w) ** 1.4 * (1 - 0.35 * w), pitch];
}
