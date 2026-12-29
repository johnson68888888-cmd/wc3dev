// Distinct bare-hand gestures and one attached blade. The same planted feet steer the weight shift of the hips.
import { MathUtils, Quaternion, Vector3 } from 'three';

const { smoothstep: ramp } = MathUtils;
const v = (...xyz) => new Vector3(...xyz);
const curve = (t, a, b, c, d) => ramp(t, a, b) - ramp(t, c, d);

function drawPower(t, row) {
  const end = row.after.at(-1);
  const gather = ramp(t, -row.hit, -0.251);
  const snap = ramp(t, -0.236, 0.012);
  const rest = ramp(t, end + 0.073, end + 0.807);
  const pulse = row.after.reduce((acc, beat) => acc + Math.exp(-(((t - beat - 0.041) * 10.7) ** 2)), 0);
  return { t, row, end, gather, snap, held: snap - rest, rest, pulse, breath: Math.sin(t * 3.2) };
}

function tempest({ t, gather, snap, held, pulse, rest }) {
  const hoist = gather - snap;
  const raise = curve(t, 0.711, 1.128, 1.297, 1.53);
  const drive = held - raise;
  const reach = v(-0.419, 2.18, -0.13).lerp(v(-0.163, 1.33 - 0.31 * pulse, 0.88), snap - raise);
  const brace = v(0.177, 1.326, 0.581).lerp(v(0.454, 1.084, -0.084), snap - raise);
  return {
    drop: 0.043 * hoist + 0.131 * drive + 0.057 * pulse,
    lean: -0.41 * (hoist + raise) + 0.32 * drive + 0.21 * pulse,
    twist: -0.77 * (hoist + raise) + 0.81 * drive,
    right: reach,
    left: brace,
    tilt: -1.38 - 0.65 * (hoist + raise) + 0.42 * pulse + rest * 0.66,
  };
}

function glacier({ t, gather, snap, held, end, pulse }) {
  const brace = gather - snap;
  const rise = ramp(t, 0.024, 1.244);
  const breakIce = ramp(t, end - 0.16, end + 0.104);
  const sweep = (s) =>
    v(0.151 * s, 1.54, 0.37)
      .lerp(v(0.232 * s, 0.293, 0.72), snap)
      .lerp(v(0.419 * s, 1.76, 0.493), rise)
      .lerp(v(0.753 * s, 1.26, -0.032), breakIce);
  return {
    drop: 0.076 * brace + 0.341 * (snap - rise) + 0.061 * pulse,
    lean: -0.21 * brace + 0.916 * (snap - rise) - 0.175 * held,
    twist: 0.19 * held,
    right: sweep(-1),
    left: sweep(1),
    tilt: -1.21 + 0.71 * (snap - rise),
  };
}

function firestorm({ t, gather, snap, held, rest }) {
  const wind = gather - snap;
  const spin = (t - 0.01) * 5.31;
  const swirl = ramp(t, -0.04, 0.28) * (1 - rest);
  const scooping = (s) =>
    v(0.26 * s - 0.34, 0.95 + 0.15 * s, 0.184 + 0.38 * s)
      .lerp(v(s * 0.372, 1.43, 0.72), snap)
      .add(v(s * 0.222 * Math.cos(spin), s * 0.32 * Math.sin(spin), s * 0.16 * Math.cos(spin)).multiplyScalar(swirl));
  return {
    drop: 0.216 * wind + 0.028 * held,
    lean: 0.381 * wind - 0.04 * held,
    twist: -0.96 * wind + 0.49 * held + 0.37 * swirl * Math.cos(spin),
    right: scooping(-1),
    left: scooping(1),
    tilt: -1.324 + 0.52 * wind,
  };
}

function gate({ t, gather, snap, held, end, pulse }) {
  const split = ramp(t, -0.076, 0.433);
  const seal = ramp(t, end - 0.41, end + 0.04);
  const summon = (s) =>
    v(0.36 * s, 0.51, 0.49)
      .lerp(v(0.207 * s, 2.11, 0.28), snap)
      .lerp(v(0.841 * s, 1.637 - 0.053 * pulse, 0.148), split)
      .lerp(v(0.081 * s, 1.152, 0.61), seal);
  return {
    drop: 0.286 * (gather - snap) + 0.086 * pulse,
    lean: 0.669 * (gather - snap) - 0.257 * held + 0.31 * seal * held,
    twist: 0.29 * held,
    right: summon(-1),
    left: summon(1),
    tilt: -0.592 - 1.21 * held + 0.72 * split * held,
  };
}

function briar({ t, gather, snap, held, pulse, end }) {
  const pull = ramp(t, -0.018, 0.57);
  const cinch = ramp(t, 0.95, 1.309);
  const free = ramp(t, end - 0.12, end + 0.19);
  const claw = (s) =>
    v(0.61 * s, 1.17, -0.09)
      .lerp(v(0.347 * s, 0.472, 0.735), snap)
      .lerp(v(0.561 * s, 1.48 + s * 0.17, 0.34), pull)
      .lerp(v(0.108 * s, 1.31 + 0.059 * pulse, 0.43), cinch)
      .lerp(v(0.71 * s, 0.97, 0.02), free);
  return {
    drop: 0.09 * (gather - snap) + 0.291 * (snap - pull) + 0.071 * held,
    lean: 0.78 * (snap - pull) - 0.141 * held,
    twist: -0.361 * gather * (1 - pull) + 0.23 * held,
    right: claw(-1),
    left: claw(1),
    tilt: -0.45 - 0.64 * (pull - free),
  };
}

function sweep(edge, next, t) {
  const delta = new Quaternion().setFromUnitVectors(edge.normalize(), next.normalize());
  return edge.applyQuaternion(new Quaternion().slerp(delta, t));
}

function rift({ t, row, gather, snap, held }) {
  const [second, third, release] = row.after;
  const back = ramp(t, second - 0.049, second + 0.033);
  const cleave = ramp(t, third - 0.054, third + 0.034);
  const close = ramp(t, release - 0.066, release + 0.021);
  const hit = ramp(t, -0.058, 0.032);
  const first = hit - back;
  const reverse = back - cleave;
  const last = cleave - close;
  const sword = v(-0.59, 1.936, 0.015)
    .lerp(v(0.376, 1.016, 0.552), hit)
    .lerp(v(-0.68, 1.07, 0.239), back)
    .lerp(v(0.341, 1.74, 0.513), cleave)
    .lerp(v(-0.186, 1.153, 0.892), close);
  const across = held * (first + last);
  const edge = v(-0.596, 0.778, -0.18);
  sweep(edge, v(0.801, -0.53, 0.29), hit);
  sweep(edge, v(-0.811, -0.301, 0.34), back);
  sweep(edge, v(0.773, 0.52, 0.36), cleave);
  sweep(edge, v(-0.203, 0.094, 0.96), close);
  return {
    drop: 0.118 * (gather - snap) + 0.158 * held + 0.038 * reverse,
    lean: 0.195 * across + 0.16 * held + 0.283 * close * held,
    twist: -0.794 * (gather - hit) + 1.096 * across - 0.85 * reverse + 0.692 * close * held,
    right: sword,
    left: v(0.528, 1.101, 0.464 - 0.624 * (first + last + close)),
    edge,
    tilt: -1.27,
  };
}

function seraph({ t, gather, snap, held, pulse }) {
  const high = curve(t, -1.019, -0.364, -0.331, 0.174);
  const wing = (s) =>
    v(-s * 0.087, 1.401 + s * 0.083, 0.302).lerp(
      v(0.694 * s, 1.788 + 0.079 * pulse + 0.083 * Math.sin(t * 3.1), 0.242),
      snap,
    );
  return {
    drop: 0.122 * (gather - snap),
    lean: -0.263 * held - 0.143 * high,
    twist: 0.26 * held,
    right: wing(-1),
    left: wing(1),
    tilt: -0.761 - 0.592 * held,
    air: curve(t, -1, -0.22, 2.51, 3.38),
  };
}

function bloodmoon({ t, gather, snap, held, pulse, end }) {
  const siphon = ramp(t, 0.13, 2.143);
  const release = ramp(t, end - 0.21, end + 0.16);
  const right = v(-0.641, 1.537, -0.122)
    .lerp(v(-0.28, 2.206, 0.204), snap)
    .lerp(v(-0.127, 1.447 - 0.066 * pulse, 0.46), siphon)
    .lerp(v(-0.456, 1.074, 0.076), release);
  const left = v(0.29, 1.271, 0.67)
    .lerp(v(0.58, 1.13, 0.4), snap)
    .lerp(v(0.187, 1.12, 0.363), siphon);
  return {
    drop: 0.16 * (gather - snap) + 0.122 * pulse,
    lean: -0.281 * held + 0.162 * pulse,
    twist: -0.47 * (gather - snap) + 0.346 * held,
    right,
    left,
    tilt: -1.04 - 0.96 * (snap - siphon),
  };
}

const shapes = { tempest, glacier, firestorm, gate, briar, rift, seraph, bloodmoon };
function perform(key, time, row, rig) {
  const flow = drawPower(time, row);
  if (key === 'rift') {
    flow.gather = ramp(time, -row.hit, -0.092);
    flow.snap = ramp(time, -0.117, 0.014);
    flow.held = flow.snap - flow.rest;
  }
  const { gather, held, rest, breath } = flow;
  const { drop, lean, twist, right, left, tilt, air = 0, edge } = shapes[key](flow);
  const { stance, leg, arm, garment, pointBlade } = rig;
  stance(0.929 + 0.009 * breath - drop, 0.127 + lean, -0.259 + twist, -0.21 + 0.27 * twist, 0.084 * held);
  const dash = key === 'rift' ? ramp(time, row.after[1], row.after[2]) - rest : 0;
  const stride = Math.sin(Math.PI * dash);
  leg('l', v(0.225, 0.184 + 0.111 * air + 0.17 * stride, 0.297 - 0.057 * air + 0.21 * dash), 0.94 * air);
  leg('r', v(-0.248, 0.184 + 0.221 * air, -0.28 - 0.113 * air), 1.21 * air);
  for (const s of ['l', 'r']) {
    const sign = s === 'r' ? -1 : 1;
    const idle = v(0.374 * sign, 0.97 + 0.019 * breath, 0.217);
    const hand = idle.clone().lerp(s === 'l' ? left : right, gather - rest);
    arm(s, hand, -0.447 + (tilt + 0.447) * (gather - rest), -0.187 * sign);
  }
  if (edge)
    pointBlade(
      v(-0.624, -0.449, 0.479)
        .lerp(edge, gather - rest)
        .normalize(),
    );
  garment.pose(time, (0.17 + 0.34 * air) * held, 0.16 * held + 0.81 * air);
}

export function gestures(casts, rig) {
  const result = {};
  for (const key of Object.keys(shapes)) {
    const row = casts[key];
    const end = row.after.at(-1) + (key === 'seraph' ? 1.49 : 0.91);
    const pose = (t) => perform(key, t, row, rig);
    const frames = key === 'rift' ? 128 : Math.ceil(24 * (end + row.hit));
    result[key] = [pose, -row.hit, end, frames];
    result[`${key}Rest`] = [pose, end, row.life - row.hit, 17];
  }
  return result;
}
