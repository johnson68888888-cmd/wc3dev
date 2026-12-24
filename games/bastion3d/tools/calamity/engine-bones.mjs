// The runaway god-body's skeleton, measured on the art (its unit, +x ahead, +y up, +z to his right). His two halves are
// not alike: steel on his right, bone on his left, and each has joints of its own.
import { Vector3 } from 'three';

/** How far the art stands ahead of the middle between its feet. */
export const AHEAD = 0.09;
/** The ground under him as the art stands. */
export const FLOOR = -0.472;
const v3 = ([x, y, z]) => new Vector3(x - AHEAD, y, z);
export const SIDES = ['R', 'L'];
export const TRUNK = {
  Hips: v3([0.09, 0.02, 0]),
  Waist: v3([0.085, 0.085, 0]),
  Chest: v3([0.08, 0.14, 0]),
  Head: v3([0.105, 0.28, -0.005]),
  Heart: v3([0.16, 0.16, -0.02]),
};
const limb = (o) => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, v3(p)]));
/** `palm`: which way the hand of the art looks; fingers as lines from the knuckle to the tip, the thumb last. */
export const LIMBS = {
  R: {
    ...limb({
      shoulder: [0.085, 0.24, 0.135],
      elbow: [0.08, 0.095, 0.175],
      wrist: [0.115, -0.068, 0.235],
      hip: [0.09, 0, 0.065],
      knee: [0.1, -0.145, 0.11],
      ankle: [0.075, -0.365, 0.15],
    }),
    palm: new Vector3(-0.25, 0, -1).normalize(),
    fingers: [
      [
        [0.153, -0.132, 0.238],
        [0.156, -0.164, 0.236],
        [0.14, -0.204, 0.205],
      ],
      [
        [0.133, -0.134, 0.251],
        [0.134, -0.168, 0.253],
        [0.118, -0.201, 0.222],
      ],
      [
        [0.117, -0.134, 0.26],
        [0.114, -0.162, 0.256],
        [0.103, -0.19, 0.23],
      ],
      [
        [0.093, -0.132, 0.262],
        [0.089, -0.158, 0.257],
        [0.08, -0.176, 0.24],
      ],
      [
        [0.143, -0.09, 0.212],
        [0.158, -0.125, 0.193],
        [0.16, -0.166, 0.188],
      ],
    ].map((f) => f.map(v3)),
  },
  L: {
    ...limb({
      shoulder: [0.085, 0.24, -0.14],
      elbow: [0.08, 0.085, -0.2],
      wrist: [0.145, -0.072, -0.275],
      hip: [0.09, 0, -0.085],
      knee: [0.105, -0.145, -0.14],
      ankle: [0.08, -0.365, -0.165],
    }),
    palm: new Vector3(-0.75, 0, 0.65).normalize(),
    fingers: [
      [
        [0.195, -0.115, -0.287],
        [0.212, -0.155, -0.29],
        [0.203, -0.226, -0.242],
      ],
      [
        [0.17, -0.12, -0.31],
        [0.18, -0.16, -0.323],
        [0.144, -0.247, -0.288],
      ],
      [
        [0.147, -0.115, -0.33],
        [0.138, -0.155, -0.346],
        [0.093, -0.232, -0.33],
      ],
      [
        [0.18, -0.082, -0.25],
        [0.198, -0.13, -0.236],
        [0.2, -0.191, -0.23],
      ],
    ].map((f) => f.map(v3)),
  },
};
/** The steel wing: an arm to the hub, and feathers that fan out of it, by their tips from the uppermost down. */
const STEEL = {
  root: v3([0.0, 0.2, 0.045]),
  hub: v3([-0.05, 0.365, 0.215]),
  tips: [
    [-0.14, 0.27, 0.41],
    [-0.16, 0.185, 0.44],
    [-0.18, 0.0, 0.487],
    [-0.17, -0.18, 0.48],
    [-0.15, -0.2, 0.4],
  ].map(v3),
};
/** The bone wing: an arm to its elbow, the long finger, and two ribs that carry the torn web. */
const BONE = {
  root: v3([0.0, 0.21, -0.06]),
  hub: v3([-0.075, 0.375, -0.265]),
  lead: [
    [-0.12, 0.385, -0.35],
    [-0.17, 0.24, -0.43],
    [-0.225, -0.01, -0.49],
  ].map(v3),
  ribs: [
    [-0.1, 0.2, -0.295],
    [-0.14, 0.105, -0.38],
  ].map(v3),
};
/** Segments a vertex of a wing may follow: [bone, from, to]. */
export const WINGS = {
  R: [['WR', STEEL.root, STEEL.hub], ...STEEL.tips.map((t, i) => [`WR${i}`, STEEL.hub, t])],
  L: [
    ['WL', BONE.root, BONE.hub],
    ['WLa', BONE.hub, BONE.lead[0]],
    ['WLb', BONE.lead[0], BONE.lead[1]],
    ['WLc', BONE.lead[1], BONE.lead[2]],
    ['WL0', BONE.hub, BONE.ribs[0]],
    ['WL1', BONE.hub, BONE.ribs[1]],
  ],
};
const UNDER = { WR: 'Chest', WL: 'Chest', WRh: 'WR', WLh: 'WL', WLa: 'WLh', WLb: 'WLa', WLc: 'WLb' };
/** Bone name -> { up: parent, at, along?: where it ends }. */
export function skeleton() {
  const { Hips, Waist, Chest, Head, Heart } = TRUNK;
  const out = {
    Root: { at: new Vector3() },
    Hips: { up: 'Root', at: Hips },
    Waist: { up: 'Hips', at: Waist },
    Chest: { up: 'Waist', at: Chest },
    Head: { up: 'Chest', at: Head },
    Heart: { up: 'Chest', at: Heart },
  };
  for (const s of SIDES) {
    const l = LIMBS[s];
    out[`Pad${s}`] = { up: 'Chest', at: l.shoulder };
    out[`Upper${s}`] = { up: 'Root', at: l.shoulder };
    out[`Fore${s}`] = { up: 'Root', at: l.elbow };
    out[`Hand${s}`] = { up: 'Root', at: l.wrist, along: l.fingers[1][0] };
    for (const [f, [a, b, c]] of l.fingers.entries()) {
      out[`F${s}${f}`] = { up: `Hand${s}`, at: a, along: b };
      out[`G${s}${f}`] = { up: `F${s}${f}`, at: b, along: c };
    }
    out[`Thigh${s}`] = { up: 'Root', at: l.hip };
    out[`Shin${s}`] = { up: 'Root', at: l.knee };
    out[`Foot${s}`] = { up: 'Root', at: l.ankle, along: v3([0.2, FLOOR, l.ankle.z]) };
    const [[name, root, hub], ...rest] = WINGS[s];
    out[name] = { up: UNDER[name], at: root };
    out[`${name}h`] = { up: name, at: hub };
    for (const [n, a, b] of rest) out[n] = { up: UNDER[n] ?? `${name}h`, at: a, along: b };
  }
  return out;
}
