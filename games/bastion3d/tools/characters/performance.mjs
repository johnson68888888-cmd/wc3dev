// Motion arcs are keyed in cycle space. Keep the game contact clock independent of sample count.
import { Euler, Quaternion, Vector3 } from 'three/webgpu';
import {
  FIRE_IDLE_POSE,
  FIRE_THROW_POSE,
  FIRE_WIND_POSE,
  FOOTMAN_SLASH_POSE,
  FOOTMAN_WIND_POSE,
} from '../../src/data/firebearer-pose.ts';
import { GUARD_IDLE_POSE, GUARD_READY_POSE } from '../../src/data/hero-pose.ts';
import { Z_TRACKS } from '../../src/data/motion/tracks.ts';
import { SOL_AIM_POSE, SOL_IDLE_POSE, SOL_RECOIL } from '../../src/data/pose.ts';
import { UDEF } from '../../src/data/units.ts';
import { ZT } from '../../src/data/zombies.ts';
import { motionKeys, sampleMotion } from '../../src/zombies/zombie-attack-pose.ts';
import { digits, ease, sides } from './anatomy.mjs';
import { lament } from './lament.mjs';

const tau = 2 * Math.PI;
const { sin, cos, max } = Math;
const mix = (a, b, k) =>
  Object.fromEntries(
    [...new Set([...Object.keys(a), ...Object.keys(b)])].map((n) => [n, (a[n] ?? 0) * (1 - k) + (b[n] ?? 0) * k]),
  );
const bell = (u, start, peak, end) => ease(start, peak, u) * ease(end, peak, u);
const soldiers = ['ranger', 'sniper', 'guardsman', 'firebearer'];
function guard(u, base) {
  const wind = bell(u, 0.08, 0.37, 0.55);
  const impact = bell(u, 0.37, 0.55, 0.89);
  const p = mix(
    mix(mix(base, GUARD_READY_POSE, bell(u, 0, 0.08, 1)), FOOTMAN_WIND_POSE, wind),
    FOOTMAN_SLASH_POSE,
    impact,
  );
  const drive = bell(u, 0.49, 0.61, 0.83);
  p.twist += 0.16 * drive;
  p.headY -= 0.19 * drive;
  p.armR += 0.48 * drive;
  p.hipY -= 0.024 * drive;
  return p;
}
function toss(u, base) {
  const p = mix(mix(base, FIRE_WIND_POSE, bell(u, 0.24, 0.46, 0.55)), FIRE_THROW_POSE, bell(u, 0.46, 0.55, 0.81));
  const reach = bell(u, 0.48, 0.59, 0.74);
  p.armR -= 0.22 * reach;
  p.twist += 0.17 * reach;
  p.elbowL -= 0.28 * reach;
  p.headY -= 0.15 * reach;
  return p;
}
function marksman(u, base, rifle) {
  const R = SOL_RECOIL;
  const p = mix(base, rifle ? SOL_AIM_POSE.rifle : SOL_AIM_POSE.crossbow, bell(u, 0, 0.41, 1));
  const kick = bell(u, 0.55, 0.575, rifle ? 0.75 : 0.69) * (rifle ? 1 : 0.55);
  p.armR += R.armLift * kick;
  p.armL += R.armLift * kick;
  p.elbowR += R.elbowFlex * kick;
  p.elbowL += 0.7 * R.elbowFlex * kick;
  p.wpnRecoil = kick * (rifle ? R.kickRifle : R.kickCrossbow);
  p.lean += R.leanBack * kick;
  p.headX += R.headNod * kick;
  p.wpnX += R.wpnLift * kick;
  p.headY += bell(u, 0.68, 0.84, 1) * (rifle ? -0.12 : 0.21);
  return p;
}
function watch(i, u, p) {
  const a = tau * u;
  const b = sin(a * 2);
  const check = bell(u, 0.26, 0.49, 0.78);
  p.headY += sin(a) * [0.34, 0.12, 0.21, 0.27][i] + check * [0.11, -0.22, 0.12, -0.28][i];
  p.headX += 0.04 * b + check * [-0.1, 0.04, 0.08, 0.26][i];
  p.twist += 0.056 * sin(a - 0.5);
  p.roll += 0.022 * sin(a + 0.4);
  p.lean += 0.014 * b;
  p.hipX = 0.016 * sin(a);
  p.hipY += 0.005 * b;
  p.armL += 0.018 * b - check * [0.05, 0.12, 0.22, 0.07][i];
  p.armR += 0.018 * b - check * [0.05, 0.12, 0.1, 0.31][i];
  if (i === 2) p.elbowL += 0.12 * check;
  return p;
}
function living(i, u, attack) {
  const base = { ...[SOL_IDLE_POSE.crossbow, SOL_IDLE_POSE.rifle, GUARD_IDLE_POSE, FIRE_IDLE_POSE][i] };
  const p = attack ? [marksman, marksman, guard, toss][i](u, base, i === 1) : watch(i, u, base);
  p.headX -= [0.095, 0.11, 0.14, 0.115][i];
  p.legLz = p.legSplay;
  p.legRz = -p.legSplay;
  return p;
}
// Stride length, push-off, shoulder counter-swing, stance lean, left limp, trailing wrist, jaw opening.
const beats = [
  [0.46, 0.69, 0.07, 0.09, 0, 0, 0],
  [0.4, 0.6, 0.05, 0.12, 0, 0, 0],
  [0.38, 0.55, 0.11, 0.13, 0, 0, 0],
  [0.42, 0.68, 0.36, 0.095, 0, 0.08, 0],
  null,
  null,
  null,
  null,
  null,
  null,
  [0.33, 0.47, 0.42, 0.29, 0.35, 0.26, 0.22],
  [0.3, 0.39, 0.26, 0.14, 0.13, 0.34, 0.11],
  [0.79, 1.16, 0.89, 0.54, 0, 0.27, 0.39],
  [0.31, 0.49, 0.28, 0.17, 0.16, 0.15, 0.3],
  [0.29, 0.52, 0.17, 0.22, 0.25, 0.32, 0.17],
  [0.38, 0.59, 0.09, 0.27, 0.08, 0.05, 0.2],
  [0.68, 0.94, 0.75, 0.35, 0, 0.41, 0.29],
  [0.35, 0.5, 0.38, 0.08, 0, 0.15, 0.09],
  [0.43, 0.79, 0.51, 0.32, 0, 0.36, 0.28],
  [0.23, 0.34, 0.16, 0.04, 0, 0.17, 0.06],
];
function gait(i, u, p) {
  const [step, knee, swing, lean, limp] = beats[i];
  const a = tau * u;
  const s = sin(a);
  const rise = cos(2 * a);
  for (const [j, side] of sides.entries()) {
    const ph = a + j * Math.PI;
    const w = j ? 1 : 1 - limp;
    p[`leg${side}`] = -step * sin(ph) * w - 0.048;
    p[`knee${side}`] = 0.064 + knee * max(0, cos(ph - 0.21)) ** 2 * w;
    p[`arm${side}`] = (p[`arm${side}`] ?? 0) + swing * sin(ph - 0.19) * (i === 3 && j ? 0.17 : 1);
    p[`elbow${side}`] = (p[`elbow${side}`] ?? 0) - 0.21 * swing * max(0, -sin(ph));
    p[`leg${side}z`] = j ? -0.049 : 0.049;
  }
  p.lean = lean + 0.027 * rise;
  p.twist = (p.twist ?? 0) + s * (0.083 + step * 0.17);
  p.headY = (p.headY ?? 0) - 0.11 * s;
  p.headX = (p.headX ?? 0) - 0.024 * rise;
  p.roll = 0.04 * s + 0.15 * limp;
  p.hipY = -0.025 - step * 0.065 * (1 - rise) - 0.025 * s * limp;
  p.hipX = 0.031 * cos(a);
  return p;
}
function limbs(out, p, i, mode, u, s, j) {
  const sign = j ? -1 : 1;
  const a = tau * u + j * Math.PI;
  const reach = mode === 1 ? bell(u, 0.24, 0.55, 0.82) : 0;
  const wave = sin(a - 0.75);
  const [, , , , , wrist] = beats[i];
  const raise = p[`arm${s}`] ?? 0;
  const lift = 0.048 * raise;
  out[`Clavicle${s}`] = [lift, sign * reach * 0.043, -sign * lift];
  out[`UpperArm${s}`] = [raise - lift, p[`arm${s}y`], (p[`arm${s}z`] ?? 0) + sign * lift];
  out[`Forearm${s}`] = [p[`elbow${s}`]];
  const free = (i >= 10 && i !== 15) || (i === 3 && !j);
  const curl = free ? 0.18 + 0.093 * wave + 0.37 * reach : 0.09;
  out[`Wrist${s}`] = [free ? wrist * (0.45 * wave - reach) : 0, 0, free ? sign * 0.088 * wave : 0];
  out[`Palm${s}`] = [free ? 0.07 * wave : 0];
  for (const [n, d] of digits.entries()) {
    const k = sign * (n === 4 ? 0.42 : -1) * (curl + 0.031 * sin(a - 0.52 * n));
    out[d + s] = [0, 0, k];
    out[`${d}Tip${s}`] = [0, 0, k * 0.68];
  }
  stride(out, p, mode, u, s, a, sign, wave, reach);
}
function stride(out, p, mode, u, s, a, sign, wave, reach) {
  const thigh = p[`leg${s}`] ?? 0;
  const knee = p[`knee${s}`] ?? 0;
  out[`Thigh${s}`] = [thigh, 0, p[`leg${s}z`]];
  out[`Shin${s}`] = [knee];
  const step = mode === 0 ? max(0, cos(a + 0.59)) : 0;
  out[`Foot${s}`] = [-0.84 * (thigh + knee) + 0.35 * step];
  out[`Toe${s}`] = [-0.36 * step];
  out[`Mantle${s}`] = [-0.105 + 0.075 * wave - 0.18 * reach, 0, sign * 0.023];
  out[`Hem${s}`] = [0.097 * sin(a - 1.37) - 0.11 * reach];
  out[`Sac${s}`] = [0.075 * sin(a * 2), 0, sign * (0.04 * wave + 0.12 * reach)];
  out[`Spur${s}`] = [0.19 * wave - 0.31 * reach, sign * 0.25 * reach, 0.11 * wave];
  out[`SpurTip${s}`] = [0.21 * sin(a - 1.3), 0, sign * 0.18 * reach];
  const fan = mode === 1 ? bell(u, 0.12, 0.46, 0.91) : 0;
  out[`Wing${s}`] = [0, sign * (0.16 + 0.5 * fan), sign * (0.08 * sin(tau * u) + 0.18 * fan)];
  out[`WingTip${s}`] = [0, sign * (0.14 * fan + 0.08 * sin(tau * u - 0.94)), sign * 0.11 * fan];
}
function articulate(p, i, mode, u) {
  const {
    lean = 0,
    twist = 0,
    roll = 0,
    headX = 0,
    headY = 0,
    hipX = 0,
    hipY = 0,
    wpnX = 0,
    wpnY = 0,
    wpnZ = 0,
    wpnRecoil = 0,
  } = p;
  const drive = mode === 1 ? bell(u, 0.38, 0.55, 0.78) : 0;
  const fall = mode === 2 ? ease(0.07, 0.59, u) : 0;
  const shift = new Vector3(0, wpnRecoil, 0).applyQuaternion(
    new Quaternion().setFromEuler(new Euler(wpnX, wpnY, wpnZ, 'YZX')),
  );
  const wave = sin(tau * u);
  const out = {
    Root: [-1.53 * fall, 0, 0, 'YXZ', [0, 0.16 * fall - 0.72 * ease(0.77, 1, u) * Number(mode === 2), 0]],
    Pelvis: [0, 0, 0, 'YXZ', [hipX, hipY, 0.055 * drive]],
    Spine: [lean * 0.69, twist * 0.57, roll * 0.61, 'YZX'],
    Chest: [lean * 0.31, twist * 0.43, roll * 0.39, 'YZX'],
    Neck: [headX * 0.35, headY * 0.42, -roll * 0.17],
    Head: [headX * 0.65, headY * 0.58, 0.022 * wave],
    Jaw: [beats[i][6] * (0.32 + 0.23 * wave + drive)],
    Belly: [0.044 * sin(tau * u * 2 - 0.84) + 0.09 * drive, 0, 0.04 * wave],
    GripR: [wpnX, wpnY, wpnZ, 'YZX', shift.toArray()],
  };
  for (const [j, s] of sides.entries()) limbs(out, p, i, mode, u, s, j);
  return out;
}
export function performanceFor(id) {
  const i = Number(id.slice(0, 2));
  const actor = i === 19 ? lament : Z_TRACKS[i - 10];
  const rate = actor ? ZT[[12, 16].includes(i) ? 1 : [13, 17, 18, 19].includes(i) ? 2 : 0].atk : UDEF[soldiers[i]].rate;
  const idle = actor ? motionKeys(actor.rest, actor.idle) : null;
  const attack = actor ? motionKeys(actor.rest, actor.attack) : null;
  const rest = () => (actor ? { ...actor.rest } : living(i, 0, false));
  return [
    ['Idle', actor?.seconds ?? 6, (u) => articulate(actor ? sampleMotion(idle, u) : living(i, u, false), i, 3, u)],
    ['Walk', 1, (u) => articulate(gait(i, u, rest()), i, 0, u)],
    ['Attack', rate, (u) => articulate(actor ? sampleMotion(attack, u) : living(i, u, true), i, 1, u)],
    [
      'Die',
      1,
      (u) =>
        articulate(
          mix(rest(), { armLz: 0.56, armRz: -0.34, kneeL: 0.43, kneeR: 0.25, headX: 0.24 }, ease(0, 0.49, u)),
          i,
          2,
          u,
        ),
    ],
  ];
}
