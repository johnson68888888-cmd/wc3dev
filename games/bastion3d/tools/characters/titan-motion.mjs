// Choreography for the shared siege beam and the winged horde hero, solved in model space.
import { Quaternion, Vector3 } from 'three/webgpu';
import { ZOMBIE } from '../../src/data/zombies.ts';
import { mq, pos, rot } from './mixamo-source.mjs';

function ramp(t, a, b) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}
function beats(clip, i) {
  const t = i / 40;
  const h = ZOMBIE.hitAt;
  const release = clip === 'Attack' ? ramp(t, h - 0.21, h) : 0;
  return {
    rise: clip === 'Attack' ? ramp(t, 0, h - 0.21) - release : 0,
    hit: release - (clip === 'Attack' ? ramp(t, h + 0.08, 1) : 0),
    sway: Math.sin(t * Math.PI * 2),
    fall: clip === 'Die' ? ramp(t, 0.06, 0.88) : 0,
  };
}
export function beam(rig, f, clip, i, bend, world) {
  const { rise, hit, sway } = beats(clip, i);
  const angle = 0.26 + 0.038 * sway + 0.83 * rise - 0.55 * hit;
  const q = mq(-angle, -0.14 + 0.19 * hit, 0.08);
  const center = pos(rig.byName.get('Spine2')).add(
    new Vector3(0.27 + 0.035 * rise, -0.345 + 0.335 * rise - 0.066 * hit, 0.64 + 0.086 * rise + 0.105 * hit),
  );
  const hands = [];
  for (const [side, sign] of [
    ['Right', -1],
    ['Left', 1],
  ]) {
    const names = ['Arm', 'ForeArm', 'Hand'].map((k) => side + k);
    const [a, b, c] = names.map((k) => pos(rig.byName.get(k)));
    const reach = a.distanceTo(b) + b.distanceTo(c) - 0.01;
    const offset = new Vector3(sign * 0.272, -0.109, sign * 0.15 - 0.122).applyQuaternion(q);
    hands.push({ side, sign, names, a, reach, offset });
  }
  withinReach(center, hands);
  for (const h of hands) {
    bend(rig, f, h.names, center.clone().add(h.offset), new Vector3(h.sign, -0.78, -0.6));
    const wrist = q
      .clone()
      .multiply(mq(-0.83, -h.sign * 0.54, -h.sign * 0.6))
      .multiply(rig.bindHands.get(h.side));
    world(rig, f, h.names[2], wrist);
  }
  if (clip === 'Attack' && i === Math.round(ZOMBIE.hitAt * 40)) rig.impact = { center, q };
}
export function withinReach(center, hands) {
  for (let j = 0; j < 6; j++)
    for (const h of hands) center.add(h.offset).sub(h.a).clampLength(0, h.reach).add(h.a).sub(h.offset);
}
export function procession(rig, f, clip, i, bend, world) {
  const { rise, hit, sway } = beats(clip, i);
  const walk = clip === 'Walk' ? 1 : 0;
  const rest = clip === 'Idle' ? 1 : 0;
  const chest = pos(rig.byName.get('Spine2'));
  for (const [side, s] of [
    ['Right', -1],
    ['Left', 1],
  ]) {
    const names = ['Arm', 'ForeArm', 'Hand'].map((k) => side + k);
    const priest = rig.id === '17B';
    const lead = priest && s < 0;
    const reach = lead
      ? new Vector3(-0.55 - 0.11 * rise + 0.3 * hit, -0.35 + 0.58 * rise - 0.2 * hit, 0.3 + 0.09 * rise + 0.22 * hit)
      : new Vector3(
          s * (0.365 + 0.253 * rise - 0.21 * hit),
          -0.31 + 0.045 * s * sway + 0.27 * rise + 0.33 * hit,
          0.29 + 0.14 * s * sway * walk + 0.245 * hit,
        );
    reach.y += 0.036 * rest * sway;
    if (!priest) reach.z += 0.075;
    bend(rig, f, names, reach.add(chest), new Vector3(s * 0.61, -1, -0.38));
    const pose = lead
      ? mq(-1.49 + 0.033 * sway - 0.33 * rise + 1.9 * hit, -0.16 + 0.42 * hit, 0.21).premultiply(
          mq(0, 0, 0.14 - 0.12 * hit),
        )
      : mq(-0.64 + 0.21 * walk - 0.85 * hit, -0.32 * s, s * (0.23 + 0.39 * rise));
    world(rig, f, names[2], pose.multiply(rig.bindHands.get(side)));
  }
}
function tilt(clip, drive, charge) {
  if (clip === 'Ribs') return 0.42 * drive - 0.1 * charge;
  if (clip === 'Knell') return 0.31 * drive - 0.24 * charge;
  return clip === 'Harvest' ? -0.19 * drive + 0.15 * charge : 0;
}
export function ritual(rig, clip, i) {
  const { rise, hit, sway, fall } = beats(clip, i);
  const glide = clip === 'Walk' ? 1 : 0;
  const pose = new Map();
  for (const [name, n] of rig.byName) pose.set(name, new Quaternion(...n.getRotation()));
  const at = pos(rig.byName.get('Hips'));
  const f = { pose, at };
  const t = i / 40;
  const charge = ramp(t, 0.02, 0.425) - ramp(t, 0.425, 0.56);
  const drive = ramp(t, 0.41, 0.55) - ramp(t, 0.66, 0.98);
  const spread = ramp(t, 0.06, 0.44) - ramp(t, 0.57, 0.99);
  const ribs = clip === 'Ribs';
  const knell = clip === 'Knell';
  const harvest = clip === 'Harvest';
  const lean = tilt(clip, drive, charge) + 0.025 * sway + 0.13 * glide - 0.115 * rise + 0.22 * hit;
  const turn = (k, q) => {
    const n = rig.byName.get(k);
    const parent = n.getParentNode();
    const basis = parent ? rot(parent) : new Quaternion();
    pose.get(k).premultiply(basis.clone().invert().multiply(q).multiply(basis));
  };
  turn('Hips', mq(-1.41 * fall, 0, 0.055 * sway * glide));
  turn('Spine1', mq(lean + 0.17 * fall, 0.024 * sway + (ribs ? 0.3 * charge - 0.27 * drive : 0)));
  turn('Head', mq(-lean * 0.85 + 0.125 * rise - 0.14 * hit + 0.25 * fall, 0.105 * sway));
  for (const [side, s] of [
    ['Right', -1],
    ['Left', 1],
  ]) {
    if (ribs || knell || harvest) mantleCast(turn, side, s, { charge, drive, spread, ribs, knell, harvest, sway });
    else mantleRest(turn, side, s, { rise, hit, glide, sway, fall });
  }
  return f;
}
function armHeight(ribs, knell, lead, charge, drive) {
  const height = ribs
    ? (0.43 + 1.22 * lead) * charge + (0.67 - 0.45 * lead) * drive
    : knell
      ? 1.75 * charge + 1.02 * drive
      : 0.86 * charge + 0.08 * drive;

  return height;
}
function mantleCast(turn, side, s, { charge, drive, spread, ribs, knell, harvest, sway }) {
  const lead = s < 0 ? 1 : 0;
  const height = armHeight(ribs, knell, lead, charge, drive);
  const open = ribs ? 0.31 * charge : knell ? 0.65 * charge + 0.11 * drive : 0.42 * charge + 0.16 * drive;
  // Harvest folds both joints together. Let the claws cup the ruby without crossing the chest.
  const fold = harvest ? 0.235 * drive : knell ? 0.4 * drive : 0.13 * drive;
  turn(`${side}Arm`, mq(-0.12 - height, -s * fold, s * (0.11 + 0.072 * sway + open)));
  turn(
    `${side}ForeArm`,
    mq(-0.45 - 0.46 * charge + (harvest ? -0.59 : 0.23) * drive, -s * (0.31 + fold), -s * (0.09 + 0.35 * charge)),
  );
  turn(
    `${side}Hand`,
    mq(0.21 - 0.42 * charge + (harvest ? -0.32 : 0.48) * drive, s * (0.28 - 0.4 * drive), s * (0.13 + 0.25 * spread)),
  );
  turn(
    `Wing${side[0]}`,
    mq(
      0.045 * sway + 0.2 * drive,
      s * (0.07 * sway + (knell ? 0.48 : 0.29) * charge - 0.28 * drive),
      s * (0.067 * sway + (knell ? 0.79 : harvest ? 0.45 : 0.22) * spread - 0.18 * drive),
    ),
  );
}
function mantleRest(turn, side, s, { rise, hit, glide, sway, fall }) {
  turn(
    `${side}Arm`,
    mq(
      -0.12 - 0.58 * rise - 0.96 * hit + 0.35 * glide + 0.29 * fall,
      -s * 0.31 * hit,
      s * (0.11 + 0.072 * sway - 0.18 * rise + 0.24 * hit),
    ),
  );
  turn(
    `${side}ForeArm`,
    mq(-0.45 - 0.42 * rise + 0.12 * hit + 0.41 * glide, -s * (0.31 + 0.58 * rise + 0.18 * hit), -s * 0.09),
  );
  turn(`${side}Hand`, mq(0.21 - 0.29 * rise + 0.22 * hit, s * (0.28 + 0.32 * rise), s * 0.13));
  turn(
    `Wing${side[0]}`,
    mq(
      0.045 * sway + 0.12 * hit,
      s * (0.07 * sway + 0.18 * rise - 0.21 * hit),
      s * (0.067 * sway - 0.06 * rise + 0.32 * hit - 0.16 * fall),
    ),
  );
}
