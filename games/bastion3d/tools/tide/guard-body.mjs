// T1, the drowned guard: three metres of ship's plate on short legs. Plates stay stiff; only the rags swing.
import { bind, skeleton } from './bind.mjs';
import { figureAct, figureBones, figureGrip, figureSkin, heads, placer, tipsOf } from './figure.mjs';

const TRUNK = {
  Hip: [-0.005, 0.0, 0],
  Waist: [0, 0.09, 0],
  Spine01: [0, 0.16, 0],
  Spine02: [-0.01, 0.23, 0],
  NeckTwist01: [0.01, 0.33, 0],
  Head: [0.03, 0.365, 0],
};
const SIDE = {
  Clavicle: [-0.02, 0.27, 0.12],
  Upperarm: [-0.025, 0.235, 0.235],
  Forearm: [-0.025, 0.105, 0.33],
  Hand: [0.065, -0.025, 0.372],
  Index: [
    [0.125, -0.105, 0.362],
    [0.128, -0.135, 0.352],
    [0.128, -0.158, 0.338],
    [0.126, -0.178, 0.318],
  ],
  Mid: [
    [0.09, -0.115, 0.366],
    [0.09, -0.145, 0.355],
    [0.09, -0.168, 0.34],
    [0.09, -0.188, 0.32],
  ],
  Ring: [
    [0.058, -0.112, 0.37],
    [0.056, -0.142, 0.362],
    [0.056, -0.163, 0.348],
    [0.056, -0.18, 0.33],
  ],
  Pinky: [
    [0.04, -0.11, 0.37],
    [0.04, -0.14, 0.362],
    [0.04, -0.16, 0.348],
    [0.04, -0.176, 0.33],
  ],
  Thumb: [
    [0.105, -0.035, 0.335],
    [0.118, -0.062, 0.31],
    [0.12, -0.09, 0.294],
    [0.12, -0.122, 0.284],
  ],
  Thigh: [-0.005, -0.03, 0.11],
  Calf: [0.02, -0.2, 0.17],
  Foot: [-0.025, -0.395, 0.205],
  ToeBase: [0.075, -0.45, 0.225],
};
const RAGS = {
  RagF1: ['Hips', [0.115, 0.0, 0], [0.12, -0.16, 0]],
  RagF2: ['RagF1', [0.12, -0.16, 0], [0.105, -0.36, 0]],
  RagB1: ['Hips', [-0.105, 0.0, 0], [-0.105, -0.15, 0]],
  RagR: ['Chest', [0.02, 0.21, 0.19], [0.06, 0.05, 0.175]],
  RagL: ['Chest', [0.02, 0.21, -0.19], [0.06, 0.05, -0.175]],
};
const THICK = { hips: 0.12, waist: 0.12, spine: 0.13, chest: 0.16, neck: 0.05, head: 0.08, clav: 0.03, arm: 0.075 };
Object.assign(THICK, { fore: 0.085, hand: 0.055, finger: 0.017, thigh: 0.085, calf: 0.085, foot: 0.075, toe: 0.07 });

/** The rigid parts a surface search would share out: shoulder castles, their tusks and the breastplate. */
function plates([x, y, z]) {
  const out = Math.abs(z);
  const s = z > 0 ? 'R' : 'L';
  if (out > 0.155 && y > 0.235 - 0.18 * Math.max(0, 0.2 - out)) return `Castle${s}`;
  if (out < 0.14 && y > 0.13 && y < 0.33) return 'Chest';
  if (y < 0 && y > -0.4 && out < 0.06 && x > 0.085) return y > -0.15 ? 'RagF1' : 'RagF2';
  return undefined;
}

export const guardBody = {
  id: 'T1',
  height: 3.1,
  /** His keys are written for 3.1 m; he leaves the bake this much bigger, hammer and all. */
  size: 1.26,
  tool: { id: 'W1', length: 3.1, grip: 0.54 },
  build(body) {
    const joints = heads(TRUNK, SIDE);
    const to = placer(body);
    const castles = ['R', 'L'].map((s) => [`Castle${s}`, `Clav${s}`, joints.get(`${s}_Upperarm`)]);
    const rags = Object.entries(RAGS).map(([n, [parent, at]]) => [n, parent, at]);
    skeleton(body, figureBones(body, joints, [...castles, ...rags]));
    const skin = figureSkin(body, THICK, tipsOf(TRUNK, SIDE, { crown: [0.02, 0.46, 0], toe: [0.15, -0.47, 0.225] }));
    for (const [n, [, , tip]] of Object.entries(RAGS)) skin[n] = [0.018 * body.scale, to.vector(tip)];
    const back = (p) => [p.x / body.scale, p.y / body.scale + body.low, p.z / body.scale];
    bind(body, skin, { rule: (p) => plates(back(p)), soft: 4 });
  },
  chains: (to) => [
    { bones: ['RagF1', 'RagF2'], tip: to(RAGS.RagF2[2]), stiff: 45, drag: 5, most: 45, limbs: legs(to) },
    { bones: ['RagB1'], tip: to(RAGS.RagB1[2]), stiff: 50, drag: 5, most: 45, limbs: legs(to) },
  ],
  grip: figureGrip,
  act(pose, key, grip) {
    const miss = figureAct(pose, key, grip);
    // the castle on each shoulder gives way to a raised arm by a third
    for (const s of ['R', 'L']) pose.q[pose.id(`Castle${s}`)].identity().slerp(pose.q[pose.id(`Arm${s}`)], 0.34);
    pose.solve();
    return miss;
  },
};
const legs = (to) => ['R', 'L'].map((s) => [`Thigh${s}`, `Calf${s}`, 0.085 * to.scale]);
