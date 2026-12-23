// Where each blow leaves the machine: the fist, the claw or the muzzle, in metres ahead, up and to the right of it.
import { vec } from '../duty/pose.mjs';
import { placer } from '../tide/figure.mjs';

const both = (bone, [x, y, z], mid = 0) => [
  [`${bone}R`, [x, y, z]],
  [`${bone}L`, [x, y, 2 * mid - z]],
];
const GUN = [['Tail5', [0.02, 0.175, 0.12]]];
const MAW = [['Head', [0.47, -0.1, -0.03]]];
const FANG = [['Head', [0.48, 0.07, 0]]];
/** For each clip: the points of the art, by the bone that carries them; several are averaged. A list of lists goes by
 *  blow. */
const HEART2 = [['Chest', [0.28, 0.1, 0.0175]]];
const HEART3 = [['Chest', [0.2, 0.03, 0.006]]];
const MOUTH2 = [['Head', [0.24, 0.265, -0.03]]];
const TIPS = {
  J2: {
    Attack: [['HandR', [0.27, -0.01, 0.31]]],
    AttackL: [['HandL', [0.25, 0, -0.27]]],
    Clap: HEART2,
    Breath: MOUTH2,
    Cannon: HEART2,
    Wake: MOUTH2,
    Ascend: HEART2,
  },
  J3: {
    Attack: [['HandR', [0.25, -0.11, 0.25]]],
    AttackL: [['HandL', [0.2, -0.13, -0.22]]],
    Dive: [['HandR', [0.25, -0.11, 0.25]]],
    Swords: HEART3,
    Rend: [['Head', [0.145, 0.165, -0.025]]],
    End: HEART3,
    Born: HEART3,
  },
  U01: {
    Attack: [both('Hand', [0.13, -0.07, 0.34])[0]],
    AttackL: [both('Hand', [0.13, -0.07, 0.34])[1]],
    Skill: both('Hand', [0.12, -0.09, 0.34]),
  },
  U02: {
    Attack: [
      ['ClawR', [0.21, -0.32, 0.1]],
      ['ClawL', [0.21, -0.32, -0.01]],
    ],
    Skill: [['Head', [0.25, -0.19, 0.045]]],
  },
  U03: { Attack: FANG, Skill: FANG },
  U04: {
    Attack: [
      ['Arm2_4', [0.32, -0.47, 0.14]],
      ['Arm5_4', [0.24, -0.48, -0.33]],
    ],
    Skill: [['Dome', [0.03, -0.08, -0.03]]],
  },
  U05: {
    Attack: [
      ['PalmR', [0.43, -0.22, 0.04]],
      ['PalmL', [0.48, -0.21, -0.07]],
    ],
    Shot: GUN,
    Skill: GUN,
  },
  U06: {
    Attack: [both('Hand', [0.12, -0.1, 0.22])[0]],
    AttackL: [both('Hand', [0.12, -0.1, 0.22])[1]],
    Skill: [both('Hand', [0.12, -0.1, 0.22])[0]],
  },
  U07: {
    Attack: [both('Hand', [0.19, -0.13, 0.4])[0]],
    AttackL: [both('Hand', [0.19, -0.13, 0.4])[1]],
    Skill: both('Hand', [0.19, -0.13, 0.4]),
  },
  U08: { Attack: MAW, Breath: MAW, Skill: MAW },
};
export function tipsAt(id, clip, body, pose, act) {
  const to = placer(body);
  return clip.hits.map((t) => {
    act(pose, clip.key(t));
    const points = TIPS[id][clip.name].map(([bone, p]) => pose.carry(bone, vec(to(p))));
    const mid = points.reduce((a, b) => a.add(b)).divideScalar(points.length);
    return mid.toArray().map((v) => +v.toFixed(2));
  });
}
