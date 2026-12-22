// 三首噬魂龙: asleep on its belly, three heads on the ground. The souls wake them one by one; it plants its claws, heaves
// up fore first, takes the wind in its wings and roars, each head in its own time.
import { Vector3 } from 'three';
import { RISE } from '../../src/data/rise.ts';
import { plus, table, wave } from '../duty/keys.mjs';
import { ease, turn } from '../duty/pose.mjs';
import { idlePose, towards } from './actor.mjs';

const FIELD = RISE.F06.field;
const LEGS = {
  foreR: {
    bones: ['bone_17', '0_Right_Limb_0', '0_Right_Limb_1'],
    paws: ['bone_19', 'bone_20', 'bone_21'],
    pole: [-1, 0, 0.5],
  },
  foreL: { bones: ['bone_35', '0_Left_Limb_0', '0_Left_Limb_1'], paws: ['bone_37', 'bone_38'], pole: [-1, 0, -0.5] },
  hindR: { bones: ['bone_48', '1_Right_Limb_0', '1_Right_Limb_1'], foot: '1_Right_Limb_2', pole: [1, 0, 0.5] },
  hindL: { bones: ['1_Left_Limb_0', '1_Left_Limb_1', '1_Left_Limb_2'], foot: '1_Left_Limb_3', pole: [1, 0, -0.5] },
};
const TAIL = [0, 1, 2, 3, 4];
/** Half the tail's thickness at each joint. */
const THICK = [0.85, 0.72, 0.62, 0.5, 0.4];
const STILL = [0, 0, 0];
const stand = {
  root: STILL,
  tilt: STILL,
  chest: STILL,
  neck0: STILL,
  neck1: STILL,
  'neck-1': STILL,
  skull0: STILL,
  skull1: STILL,
  'skull-1': STILL,
  tail: STILL,
  // each foot from its place in the final stance: ahead, up, right, toes up
  foreR: [0, 0, 0, 0],
  foreL: [0, 0, 0, 0],
  hindR: [0, 0, 0, 0],
  hindL: [0, 0, 0, 0],
};
const asleep = {
  ...stand,
  root: [-1.1, -0.56, 0],
  tilt: [1, 0, 0],
  chest: [5, 0, 0],
  neck0: [84, -6, 0],
  neck1: [94, -26, 10],
  'neck-1': [104, 30, -8],
  skull0: [-34, 0, 4],
  skull1: [-46, -14, 10],
  'skull-1': [-42, 14, -8],
  tail: [3, -9, 0],
  foreR: [-0.75, 0, 0.35, 0],
  foreL: [-0.6, 0, -0.45, 0],
  hindR: [-0.75, 0, 0.35, 0],
  hindL: [-0.75, 0, -0.35, 0],
};

/** The tail lies on the ground where the body would push it under. */
function rest(p) {
  for (const n of TAIL) {
    const next = `Tail_${n + 1}`;
    for (let k = 0; k < 12 && p.at(next).y < THICK[n]; k++) {
      p.face(`Tail_${n}`, turn([2.5, 0, 0]).multiply(p.facing(`Tail_${n}`)));
    }
  }
}

function pose(p, key, home, blend = 0) {
  p.reset();
  p.q.forEach((q, i) => void q.copy(home.q[i]));
  p.shift[0].copy(home.shift[0]).add(new Vector3(...key.root));
  p.bend('Root', key.tilt);
  p.bend(
    'Head_0',
    key.chest.map((x) => x / 2),
  );
  p.bend(
    'Head_1',
    key.chest.map((x) => x / 2),
  );
  for (const n of [-1, 0, 1]) {
    p.bend(`Neck${n}`, key[`neck${n}`]);
    p.bend(`Skull${n}`, key[`skull${n}`]);
  }
  for (const n of TAIL) p.bend(`Tail_${n}`, key.tail);
  p.solve();
  rest(p);
  towards(p, home, blend);
  let miss = 0;
  for (const [name, leg] of Object.entries(LEGS)) {
    const [x, y, z, toes] = key[name];
    const flat = turn([-toes, 0, 0]);
    const end = leg.bones[2];
    const at = home
      .at(end)
      .clone()
      .add(new Vector3(x, y, z));
    if (leg.foot) {
      const sole = home.at(leg.foot).clone().sub(home.at(end));
      at.add(sole).sub(sole.applyQuaternion(flat));
    }
    const pole = new Vector3(...leg.pole);
    miss = Math.max(miss, p.reach(leg.bones, at, pole, pole));
    for (const b of [end, ...(leg.paws ?? [])]) p.face(b, flat.clone().multiply(home.facing(b)));
  }
  return miss;
}

/** One head: it stirs, comes up, shakes itself and stays awake. `way`: the side it hangs to. */
function rousing(n, at, way) {
  const [neck, skull] = [`neck${n}`, `skull${n}`];
  const lift = (x, y, r) => ({ [neck]: [x, y, r] });
  const face = (x, y, r) => ({ [skull]: [x, y, r] });
  return [
    [at, { [neck]: asleep[neck], [skull]: asleep[skull] }],
    [at + 0.3, face(-44, way * 14, way * 6)],
    // the neck rises from its root; the head hangs behind, then snaps level
    [at + 0.62, { ...lift(42, way * 22, way * 8), ...face(12, way * 6, 0) }],
    [at + 1.0, { ...lift(14, way * 12, way * 4), ...face(-22, 0, 0) }],
    [at + 1.18, face(-6, way * 24, way * 10)],
    [at + 1.36, face(-8, way * -20, way * -8)],
    [at + 1.56, { ...lift(20, way * 9, 0), ...face(-12, way * 8, 0) }],
  ];
}
const alert = {
  ...stand,
  root: [-0.75, -0.16, 0],
  tilt: [2, 0, 0],
  chest: [4, 0, 0],
  neck0: [26, 0, 0],
  neck1: [22, -10, 0],
  'neck-1': [24, 12, 0],
  skull0: [-16, 0, 0],
  skull1: [-12, -6, 0],
  'skull-1': [-12, 6, 0],
  foreR: [-0.75, 0, 0.35, 0],
  foreL: [-0.1, 0, -0.3, 0],
  hindR: [-0.75, 0, 0.35, 0],
  hindL: [-0.75, 0, -0.35, 0],
};
const wake = table(asleep, [
  [0, asleep],
  ...rousing(-1, 0.1, 1),
  ...rousing(1, 1.0, -1),
  ...rousing(0, 2.0, 0.4),
  [1.9, { tail: [3, -9, 0] }],
  [2.3, { tail: [-4, 6, 0] }],
  [2.75, { tail: [5, -8, 0] }],
  // one claw after the other is set, then the forehand comes up
  [2.6, { foreL: asleep.foreL, chest: [5, 0, 0], root: asleep.root, tilt: asleep.tilt }],
  [2.85, { foreL: [-0.35, 0.4, -0.4, 14], chest: [-4, 0, 5], root: [-1.12, -0.5, 0.1] }],
  [3.05, { foreL: alert.foreL, chest: [2, 0, 2] }],
  [3.3, { foreR: asleep.foreR, root: [-1.2, -0.6, 0], chest: [8, 0, 0] }],
  [3.85, { root: [-1.0, -0.42, 0.05], tilt: [-13, 0, 0], chest: [-6, 0, -2] }],
  [4.15, { root: [-1.02, -0.44, 0], tilt: [-11, 0, 0] }],
  // the hindquarters follow
  [4.7, { root: [-0.75, -0.1, -0.06], tilt: [5, 0, 0], chest: [2, 0, 0] }],
  [5, alert],
]);
const hold = table(
  alert,
  [
    [0, alert],
    [0.7, { root: [-0.72, -0.26, 0.1], neck0: [32, 10, 0], skull0: [-14, 12, 0], neck1: [16, -14, 0] }],
    [1.3, { 'neck-1': [32, 18, 0], 'skull-1': [-2, 20, 6], skull1: [-20, -16, 0], tail: [0, 5, 0] }],
    [2.0, { root: [-0.75, -0.2, -0.12], neck0: [22, -12, 0], skull0: [-20, -14, 0], neck1: [30, -6, 0] }],
    [2.7, { 'neck-1': [18, 10, 0], 'skull-1': [-18, 0, 0], skull1: [-4, -22, -6], tail: [0, -6, 0] }],
  ],
  3.4,
);
const lunge = (n, x, y, s) => ({ [`neck${n}`]: [x, y, 0], [`skull${n}`]: [s, 0, 0] });
const exit = table(alert, [
  [0, alert],
  // it sinks into its haunches: the wings open behind it and the air holds them back
  [0.5, { root: [-1.0, -0.52, 0], tilt: [3, 0, 0], chest: [12, 0, 0], ...lunge(0, 52, 0, -28), tail: [-7, 0, 0] }],
  [0.58, lunge(1, 48, -12, -26)],
  [0.66, lunge(-1, 50, 14, -26)],
  [0.7, { foreR: alert.foreR, foreL: alert.foreL }],
  // rears on the downbeat
  [1.05, { root: [-0.6, 0.0, 0], tilt: [-19, 0, 0], chest: [-14, 0, 0], ...lunge(0, 4, 0, 6), tail: [7, 0, 0] }],
  [1.05, { foreR: [-0.1, 1.6, 0.3, -30], foreL: [0, 1.6, -0.35, -24] }],
  [1.18, lunge(1, 0, -8, 8)],
  [1.28, lunge(-1, 2, 10, 8)],
  // and comes down with all its weight
  [1.4, { foreR: [0, 0, 0.12, 0], foreL: [0, 0, -0.12, 0], root: [-0.1, -0.5, 0], tilt: [7, 0, 0], chest: [10, 0, 0] }],
  // the roar: middle head first, the others behind it
  [1.5, lunge(0, 34, 0, -20)],
  [1.72, { root: [-0.05, -0.2, 0], tilt: [-3, 0, 0], chest: [-10, 0, 0], ...lunge(0, -16, 0, -30), tail: [-5, 0, 0] }],
  [1.6, lunge(1, 32, -8, -10)],
  [1.88, lunge(1, -14, -20, -26)],
  [1.7, lunge(-1, 34, 10, -10)],
  [2.0, lunge(-1, -12, 22, -26)],
  [1.95, lunge(0, -14, 5, -33)],
  [2.15, { ...lunge(0, -15, -5, -31), ...lunge(1, -13, -24, -29) }],
  [2.35, { ...lunge(0, -12, 2, -30), ...lunge(-1, -11, 25, -29), root: [-0.05, -0.16, 0], chest: [-9, 0, 0] }],
  [1.7, { hindR: alert.hindR, hindL: alert.hindL }],
  [2.45, { hindR: alert.hindR }],
  [2.65, { hindR: [-0.35, 0.4, 0.2, -10], root: [0, -0.1, -0.12] }],
  [2.85, { hindR: [0, 0, 0, 0], hindL: alert.hindL }],
  [3.05, { hindL: [-0.35, 0.4, -0.2, -10], root: [0, -0.1, 0.1] }],
  [3.25, { hindL: [0, 0, 0, 0], foreR: [0, 0, 0.12, 0], foreL: [0, 0, -0.12, 0] }],
  [3.3, stand],
]);
const sleeping = (t, k = 1) =>
  plus(asleep, {
    root: [0, 0.05 * k * wave(t, 5), 0],
    chest: [-2.4 * k * wave(t, 5), 0, 0],
    neck0: [1.6 * k * wave(t, 5, -0.08), 0, 0],
    neck1: [1.6 * k * wave(t, 5, -0.14), 0, 0],
    'neck-1': [1.6 * k * wave(t, 5, -0.2), 0, 0],
  });

export const wyrm = {
  id: 'F06',
  height: 5.8,
  clips(body) {
    const home = idlePose(body, FIELD);
    const settle = (t) => ease(2.6, 3.6, t);
    const rise = (t) =>
      plus(
        wake(t),
        Object.fromEntries(
          ['root', 'chest'].map((n) => [n, sleeping(t, 1 - ease(2, 3, t))[n].map((x, i) => x - asleep[n][i])]),
        ),
      );
    return [
      { name: 'Sleep', seconds: 5, loop: true, pose: (p, t) => pose(p, sleeping(t), home) },
      { name: 'Wake', seconds: 5, pose: (p, t) => pose(p, rise(t), home) },
      { name: 'Hold', seconds: 3.4, loop: true, pose: (p, t) => pose(p, hold(t), home) },
      { name: 'Exit', seconds: 3.6, blend: settle, pose: (p, t) => pose(p, exit(t), home, settle(t)) },
    ];
  },
};
