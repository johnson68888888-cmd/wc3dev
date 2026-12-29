// Nine performances on the existing body. Timed wrist, shoulder and leg poses are independent of camera or playback.
import { MathUtils, Vector3 } from 'three';

import { incoming, transfer } from './skill-duel.mjs';

const { smoothstep: s } = MathUtils;
const v = (...xyz) => new Vector3(...xyz);
const pulse = (t, at, width) => Math.exp(-(((t - at) / width) ** 2));
const sweep = (angle, y) => v(Math.sin(angle), y, Math.cos(angle)).normalize();

function mirage(t, { after, launch, blade }) {
  const end = t - after[2];
  const split = s(t, launch - 0.157, launch + 0.077);
  const gather = s(t, launch + 0.01, after[0]) - s(t, after[1] - 0.013, after[1] + 0.127);
  const release = pulse(t, launch + 0.081, 0.068);
  const spring = s(t, after[0], after[2] - blade[0]);
  // Keep the calibrated blade angle at contact while moving through it in less than a tenth of a second.
  const finish = s(end * 2.91, -0.167, 0.097);
  const reach = pulse(end, 0, 0.089);
  return {
    right: v(0.09, 1.55, 0.43)
      .lerp(v(-0.68, 1.03, 0.07), split)
      .lerp(v(-0.55, 1.44, -0.3), spring)
      .lerp(v(0.27, 1.29, 0.53), finish)
      .add(v(0, 0.057, 0.363).multiplyScalar(reach))
      .add(v(0.23, -0.319, -0.294).multiplyScalar(gather))
      .add(v(0, 0.34, 0.291).multiplyScalar(release)),
    left: v(0.12, 1.44, 0.52)
      .lerp(v(0.71, 1.28, 0.27), split)
      .lerp(v(0.12, 1.55, 0.65), spring)
      .lerp(v(0.54, 1.11, -0.22), finish)
      .add(v(-0.42, 0.216, 0.44).multiplyScalar(gather)),
    edge: sweep(
      1.04 - 2.65 * split - 0.64 * spring + 3.62 * finish - 0.231 * reach - 0.566 * gather,
      0.832 - 0.98 * split + 0.24 * spring + 0.152 * finish - 0.462 * reach - 0.54 * gather + 0.414 * release,
    ),
    lean: 0.42 * spring - 0.31 * finish + 0.394 * gather - 0.286 * release,
    twist: -0.81 * spring + 1.55 * finish - 0.37 - 0.716 * gather + 0.349 * release,
    drop: 0.181 - 0.092 * split + 0.153 * spring - 0.117 * finish + 0.184 * gather - 0.089 * release,
    tilt: -0.81,
  };
}
function glaive(t, { launch, after }) {
  const throwOut = s(t, launch - 0.25, launch + 0.086);
  const reach = s(t, after[1], after[2]);
  const grab = s(t, after[2], after[2] + 0.26);
  const snap = pulse(t, launch, 0.11);
  return {
    right: v(-0.627, 1.552, -0.238)
      .lerp(v(0.065, 1.31, 0.71), throwOut)
      .lerp(v(-0.495, 1.28, 0.54), reach)
      .lerp(v(-0.64, 1.19, 0.011), grab)
      .add(v(-0.12, 0.17, 0.26).multiplyScalar(snap)),
    left: v(0.147, 1.35, 0.72)
      .lerp(v(0.59, 1.09, -0.078), throwOut)
      .lerp(v(0.38, 1.04, 0.27), reach),
    twist: -0.77 + 1.64 * throwOut - 0.88 * reach - 0.33 * grab,
    lean: -0.091 + 0.33 * throwOut - 0.24 * reach - 0.12 * grab,
    drop: 0.14 - 0.076 * throwOut + 0.091 * grab,
    tilt: -0.93,
  };
}
function riposte(t, { after }) {
  const brace = s(t, -0.46, -0.036);
  const load = s(t, 0.04, after[0]);
  const drive = s(t, after[0] + 0.05, after[1] - 0.151);
  const strike = s(t, after[1] - 0.144, after[1] + 0.156);
  const jar = pulse(t, 0.067, 0.052);
  const force = s(t, -0.002, 0.082) - s(t, 0.191, 0.39);
  const shove = pulse(t, after[0] - 0.019, 0.068);
  const coil = pulse(t, after[1] - 0.205, 0.077);
  const cut = pulse(t, after[1], 0.122);
  return {
    right: v(-0.39, 1.11, 0.29)
      .lerp(v(-0.369, 1.09, 0.55), brace)
      .lerp(v(-0.356, 1.019, 0.411), load)
      .lerp(v(-0.51, 0.831, 0.155), drive)
      .lerp(v(0.117, 1.814, 0.468), strike)
      .add(v(0.088, -0.148, -0.17).multiplyScalar(force + 0.441 * jar))
      .add(v(-0.017, -0.213, 0.286).multiplyScalar(cut))
      .add(v(-0.122, 0.267, 0.192).multiplyScalar(shove)),
    left: v(0.414, 1.48, 0.41)
      .lerp(v(-0.187, 1.067, 0.47), brace)
      .add(v(0.071, -0.186, -0.168).multiplyScalar(force))
      .add(v(-0.141, 0.209, 0.184).multiplyScalar(shove))
      .lerp(v(0.37, 1.38, 0.46), drive)
      .lerp(v(0.471, 1.14, -0.149), strike),
    edge: v(0.71, 0.75, 0.15)
      .lerp(v(0.633, 0.61, 0.42), brace)
      .lerp(v(0.79, 0.53, 0.49), load)
      .lerp(v(-0.79, -0.46, 0.45), drive)
      .lerp(v(0.62, 0.74, 0.38), strike)
      .add(v(0, -0.23, 1.13).multiplyScalar(cut)),
    drop: 0.107 * brace + 0.063 * jar + 0.1 * drive - 0.174 * strike + 0.147 * force + 0.09 * coil - 0.08 * shove,
    lean: 0.24 - 0.217 * jar - 0.33 * strike - 0.24 * force + 0.183 * shove + 0.197 * coil,
    twist: 0.18 - 0.59 * load - 0.24 * drive + 1.56 * strike - 0.323 * force - 0.233 * coil + 0.171 * shove,
    tilt: -0.37,
  };
}

function project(t, row, throwing) {
  const throws = throwing ? row.draw : [row.launch];
  const times = throwing ? throws : [throws[0], throws[0] + row.after[0], throws[0] + row.after[1]];
  const pull = pulse(t, row.after.at(-1) - 0.147, 0.193) * (throwing ? 0 : 1);
  const force = times.map((at) => pulse(t, at, 0.104));
  const right = force[0] + force[2];
  const left = force[1];
  const send = (a, side) =>
    v(0.478 * side, throwing ? 1.756 : 1.39, throwing ? -0.09 : 0.23)
      .lerp(v(0.135 * side, 1.423, 0.831), a)
      .lerp(v(0.262 * side, 1.01, 0.183), pull);
  return {
    right: send(right, -1),
    left: send(left, 1),
    tilt: -1.437 + right * 0.47,
    drop: 0.07 + 0.11 * pull,
    twist: 0.77 * (right - left) - 0.33,
    lean: 0.31 * (right + left) - 0.118 - 0.14 * pull,
  };
}
function miasma(t, { launch }) {
  const toss = s(t, launch - 0.24, launch + 0.154);
  const pulse = s(t, 0.34, 1.35);
  const close = s(t, 2.34, 2.96);
  const hand = (d) =>
    v(d * 0.18, 0.72, 0.397)
      .lerp(v(d * 0.24, 1.718, 0.676), toss)
      .lerp(v(d * 0.74, 1.212, 0.06), pulse)
      .lerp(v(d * 0.286, 0.828, 0.418), close);
  return {
    right: hand(-1),
    left: hand(1),
    twist: 0.174,
    drop: 0.186 * (1 - toss) + 0.15 * close,
    tilt: -0.43 - 1.26 * toss + 0.85 * pulse,
    lean: 0.49 - 0.65 * toss + 0.12 * pulse + 0.34 * close,
  };
}
function banner(t, { after }) {
  const lift = s(t, -0.98, -0.266);
  const slam = s(t, -0.243, 0.017);
  const recover = s(t, 0.14, 0.92);
  const salute = s(t, after[1], after[2]);
  const grip = (d) =>
    v(0, 1.091 + d * 0.2 + 0.4 * lift - 0.611 * slam + 0.246 * recover, 0.446 - 0.05 * lift + 0.039 * slam).lerp(
      d < 0 ? v(-0.216, 1.52, 0.34) : v(0.536, 1.04, 0.07),
      salute,
    );
  return {
    right: grip(-1),
    left: grip(1),
    twist: 0.143 - 0.28 * lift + 0.314 * slam + 0.31 * salute,
    lean: -0.36 * lift + 0.793 * slam - 0.43 * recover,
    drop: 0.069 - 0.082 * lift + 0.246 * slam - 0.202 * recover,
    tilt: -0.822,
  };
}
function phoenix(t, { after }) {
  const fall = s(t, -1.12, -0.08);
  const rise = s(t, after[2] - 0.346, after[3] + 0.25);
  const lift = pulse(t, after[3] + 0.162, 0.432);
  const down = fall - rise;
  const reach = (d) =>
    v(d * 0.148, 1.246, 0.31)
      .lerp(v(d * 0.316, 0.183, 0.587), down)
      .lerp(v(d * 0.783, 1.907, -0.117), lift);
  return {
    right: reach(-1),
    left: reach(1),
    tilt: -0.32 - 1.08 * lift,
    twist: 0.243 - 0.257 * down,
    lean: 0.87 * down - 0.36 * lift,
    drop: 0.437 * down - 0.084 * lift,
    air: lift,
  };
}
const shapes = {
  mirage,
  glaive,
  riposte,
  brand: (t, r) => project(t, r, false),
  miasma,
  salvo: (t, r) => project(t, r, true),
  banner,
  phoenix,
};
function play(t, row, key, rig) {
  const { right, left, edge, lean, twist, drop, tilt, air = 0 } = shapes[key](t, row);
  const end = row.after.at(-1);
  const release = s(t, end + 0.22, end + 1.147);
  const ready = key === 'banner' ? 1 : s(t, -row.hit, -row.hit + (key === 'salvo' ? 0.34 : 0.39));
  const k = ready - release;
  const breath = Math.sin(t * 3.147) * (1 - k);
  const swords = key === 'riposte' || key === 'mirage';
  rig.stance(
    0.927 + 0.012 * breath - k * drop,
    0.108 + k * lean,
    -0.18 + k * twist,
    -0.192 + 0.23 * twist * k,
    0.047 * k,
  );
  const weight = swords ? transfer(rig, t, key, row) : { cloth: 0, pull: 0 };
  if (!swords) {
    rig.leg('l', v(0.249, 0.184 + 0.036 * air, 0.27), 0.223 * air);
    rig.leg('r', v(-0.232, 0.182 + 0.131 * air, -0.213), 0.431 * air);
  }
  for (const id of ['l', 'r']) {
    const sign = id === 'l' ? 1 : -1;
    const target = v(sign * 0.369, 0.964 + 0.023 * breath, 0.247).lerp(id === 'l' ? left : right, k);
    const arm = key === 'banner' ? rig.grasp : rig.arm;
    arm(id, target, -0.461 + (tilt + 0.461) * k, -sign * 0.226);
  }
  if (edge) rig.pointBlade(v(-0.613, -0.423, 0.514).lerp(edge, k).normalize());
  rig.garment.pose(t, 0.23 * k + 0.29 * air + weight.cloth, 0.34 * air + 0.21 * k + weight.pull);
}
export function actions(casts, rig) {
  const all = {};
  for (const [key, row] of Object.entries(casts)) {
    if (key === 'rewind') {
      all[key] = [rig.sprint, -0.207, 2.37, 99];
      continue;
    }
    if (!Object.hasOwn(shapes, key)) continue;
    if (key === 'mirage') {
      // Land the final pose on a whole sample. The remaining half turn carries the sword out of the body.
      const end = row.after[2] + 1.15;
      all[key] = [(t) => play(t, row, key, rig), -row.hit, end, 1 + Math.round((end + row.hit) * 80)];
      continue;
    }
    const n = key === 'riposte' ? 46 : key === 'salvo' ? 36 : 23;
    const end = Math.min(row.life - row.hit, row.after.at(-1) + 1.189);
    all[key] = [(t) => play(t, row, key, rig), -row.hit, end, Math.ceil(n * (end + row.hit))];
  }
  const duel = casts.riposte;
  all.incoming = [(t) => incoming(rig, t, duel), -duel.hit, duel.after[1] + 1.129, 136];
  return all;
}
