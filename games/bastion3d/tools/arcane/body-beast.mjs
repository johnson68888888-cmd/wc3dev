// The witch's star beast: a lion on four legs with a jaw, a mane that lags behind it and a tail. Places are in the
// delivered file's units, ahead, up, right of its own middle line; it stands with its left hind leg out.
import { machineAct } from '../sky/act.mjs';
import { bind, skeleton } from '../tide/bind.mjs';
import { placer } from '../tide/figure.mjs';

/** The art's middle line lies this far to the right: the tail swings out to its left. */
const MID = 0.104;
/** [bone, parent, joint, thickness, tail] */
const ROWS = [
  ['Hips', null, [-0.2, 0, -0.02], 0.085, [-0.08, 0, -0.01]],
  ['Spine', 'Hips', [-0.06, 0, -0.01], 0.085, [0.08, 0.01, 0]],
  ['Chest', 'Spine', [0.09, 0.02, 0], 0.11, [0.24, 0, 0]],
  ['Neck', 'Chest', [0.25, 0.07, 0], 0.12, [0.33, 0.14, 0]],
  ['Head', 'Neck', [0.35, 0.16, 0], 0.09, [0.45, 0.16, 0]],
  ['Jaw', 'Head', [0.4, 0.125, 0], 0.02, [0.465, 0.09, 0]],
  ['Mane1', 'Neck', [0.24, 0.22, 0], 0.1, [0.12, 0.2, 0]],
  ['Mane2', 'Mane1', [0.12, 0.18, 0], 0.09, [-0.02, 0.1, 0]],
  ['ArmR', 'Chest', [0.27, 0, 0.09], 0.05, [0.215, -0.1, 0.105]],
  ['ForeR', 'ArmR', [0.215, -0.1, 0.112], 0.045, [0.262, -0.26, 0.122]],
  ['PawR', 'ForeR', [0.265, -0.29, 0.122], 0.045, [0.34, -0.345, 0.14]],
  ['ArmL', 'Chest', [0.27, 0, -0.09], 0.05, [0.215, -0.1, -0.105]],
  ['ForeL', 'ArmL', [0.215, -0.1, -0.112], 0.045, [0.262, -0.26, -0.118]],
  ['PawL', 'ForeL', [0.265, -0.29, -0.118], 0.045, [0.34, -0.345, -0.134]],
  ['ThighR', 'Hips', [-0.2, 0, 0.055], 0.06, [-0.15, -0.12, 0.04]],
  ['ShinR', 'ThighR', [-0.15, -0.13, 0.038], 0.045, [-0.28, -0.22, 0.042]],
  ['HockR', 'ShinR', [-0.3, -0.235, 0.042], 0.035, [-0.3, -0.31, 0.06]],
  ['PadR', 'HockR', [-0.3, -0.325, 0.066], 0.04, [-0.22, -0.352, 0.1]],
  ['ThighL', 'Hips', [-0.2, 0, -0.095], 0.06, [-0.145, -0.12, -0.13]],
  ['ShinL', 'ThighL', [-0.145, -0.13, -0.134], 0.045, [-0.27, -0.22, -0.18]],
  ['HockL', 'ShinL', [-0.288, -0.235, -0.188], 0.035, [-0.292, -0.31, -0.215]],
  ['PadL', 'HockL', [-0.29, -0.325, -0.22], 0.04, [-0.21, -0.352, -0.25]],
  ['Tail1', 'Hips', [-0.27, 0.04, -0.07], 0.03, [-0.32, 0.003, -0.093]],
  ['Tail2', 'Tail1', [-0.32, 0.003, -0.093], 0.022, [-0.375, -0.075, -0.13]],
  ['Tail3', 'Tail2', [-0.375, -0.075, -0.13], 0.02, [-0.43, -0.165, -0.215]],
  ['Tail4', 'Tail3', [-0.43, -0.165, -0.215], 0.022, [-0.45, -0.12, -0.35]],
  ['Tail5', 'Tail4', [-0.45, -0.12, -0.35], 0.05, [-0.42, 0.06, -0.31]],
];
const LEGS = {
  foreR: ['ArmR', 'ForeR', 'PawR'],
  foreL: ['ArmL', 'ForeL', 'PawL'],
  hindR: ['ThighR', 'ShinR', 'HockR', 'PadR'],
  hindL: ['ThighL', 'ShinL', 'HockL', 'PadL'],
};
/** Below its teeth and before the corner of its mouth. */
const inJaw = ([x, y, z]) => x > 0.405 && y > 0.05 && y < 0.118 + (x - 0.405) * 0.35 && Math.abs(z) < 0.05;
/** What a sliding limb or the mane would else drag along: the skin of its back and flanks, the beard on its chest. */
function trunk([x, y, z]) {
  if (x > 0.08 && y < -0.03 && Math.abs(z) < 0.046) return 'Chest';
  if (x < 0.15 && x > -0.14 && y > -0.06 && y < 0.098) return x > 0.04 ? 'Chest' : 'Spine';
  return undefined;
}

let pose;
export const beast = {
  id: 'BEAST',
  height: 2,
  build(body) {
    const k = body.scale;
    for (let i = 2; i < body.position.length; i += 3) body.position[i] -= MID * k;
    const to = placer(body);
    skeleton(
      body,
      ROWS.map(([n, parent, at]) => [n, parent, to(at)]),
    );
    const skin = Object.fromEntries(ROWS.map(([n, , , r, tail]) => [n, [r * k, to.vector(tail)]]));
    const rule = (p) => {
      const at = [p.x / k, p.y / k + body.low, p.z / k];
      return inJaw(at) ? 'Jaw' : trunk(at);
    };
    bind(body, skin, { soft: 7, rule });
    pose = machineAct({ legs: LEGS }, body);
  },
  act: (p, key) => pose(p, key),
  chains: (to) => [
    { bones: ['Mane1', 'Mane2'], tip: to([-0.02, 0.1, 0]), stiff: 90, drag: 10, most: 20, weight: 0.25 },
    {
      bones: ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5'],
      tip: to([-0.42, 0.06, -0.31]),
      stiff: 70,
      drag: 9,
      most: 26,
      weight: 0.25,
    },
  ],
};
