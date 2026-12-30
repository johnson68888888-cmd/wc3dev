// What the trunk of each animal does: a gallop that gathers and stretches, a pose that shifts its weight, and blows
// that load, land and settle. Angles lower the nose when positive. Distances are in model lengths.
import { keyed } from './limbs.mjs';
import { crest, smooth, TAU } from './skeleton.mjs';
import { supports } from './stride.mjs';

/** Range of the gait: spine, pitch, bounce, nod, roll. Then the idle: breath, weight shift, look. */
const nature = {
  charger: { flex: 0.085, pitch: 0.074, bob: 0.02, nod: 0.12, roll: 0.022, breath: 0.012, shift: 0.007, look: 0.15 },
  rhino: { flex: 0.05, pitch: 0.068, bob: 0.014, nod: 0.09, roll: 0.026, breath: 0.012, shift: 0.007, look: 0.12 },
  elephant: { flex: 0, pitch: 0.009, bob: 0.004, nod: 0.05, roll: 0.03, breath: 0.007, shift: 0.009, look: 0.12 },
  panther: { flex: 0.23, pitch: 0.06, bob: 0.024, nod: 0.05, roll: 0.02, breath: 0.017, shift: 0.007, look: 0.2 },
  tiger: { flex: 0.2, pitch: 0.058, bob: 0.022, nod: 0.05, roll: 0.022, breath: 0.017, shift: 0.008, look: 0.2 },
  fox: { flex: 0.15, pitch: 0.056, bob: 0.02, nod: 0.05, roll: 0.02, breath: 0.016, shift: 0.006, look: 0.24 },
};

// time, up, forward, pitch | pelvis, chest, neck, head | fore paw forward, up, pitch | hind paw forward | twist
// `low` brings the head down to the throat it goes for, `paw` is the height of the blow.
const cat = (c, low, paw) => [
  [0],
  [c * 0.42, -0.07, -0.05, 0.05, -0.1, 0.12, 0.1, -0.2, 0.03, 0, 0, 0.02, 0.05],
  [c * 0.72, -0.028, 0.03, -0.2, 0.12, -0.13, -0.1, -0.06, 0.05, 0.13, 0.5, 0, 0.1],
  [
    c,
    -0.06 * low,
    0.1,
    -0.17 + 0.14 * low,
    0.2,
    -0.08 + 0.12 * low,
    0.05 + 0.2 * low,
    0.03 - 0.3 * low,
    0.2,
    paw,
    -0.3,
    -0.03,
    -0.04,
  ],
  [c + 0.09, -0.015, 0.1, -0.04, 0.1, 0.05, 0.1, 0.03, 0.19, 0.04, -0.12, -0.03, -0.12],
  [c + 0.19, -0.062, 0.06, 0.07, -0.1, 0.12, 0.06, -0.14, 0.11, 0, 0, 0, -0.05],
  [1],
];
const blows = {
  charger: [
    [0],
    [0.27, -0.012, -0.035, -0.23, -0.1, -0.08, -0.17, 0.32, 0.03, 0.12, 0.9, 0.03, 0.05],
    [0.42, 0, 0, -0.17, -0.02, -0.06, -0.06, 0.24, 0.09, 0.12, 0.3, 0.02, 0.02],
    [0.54, -0.022, 0.05, 0.06, 0.05, 0.09, 0.26, -0.08, 0.075, 0, 0, 0, -0.05],
    [0.66, -0.026, 0.045, 0.055, 0, 0.07, 0.16, 0.05, 0.06, 0, 0, 0, -0.04],
    [1],
  ],
  rhino: [
    [0],
    [0.23, -0.026, -0.045, 0.05, 0, 0.06, 0.26, 0.2, -0.02, 0, 0, 0, 0.04],
    [0.35, -0.02, 0.03, 0.045, 0.02, 0.05, 0.31, 0.2, 0.04, 0, 0, 0, 0.02],
    // The horn meets a chest on its way up and tosses it afterwards.
    [0.442, -0.007, 0.075, -0.019, 0.034, -0.024, 0.046, -0.036, 0.07, 0, 0, 0, -0.03],
    [0.54, 0.008, 0.07, -0.11, 0.03, -0.08, -0.3, -0.3, 0.075, 0.03, 0.2, 0, -0.08],
    [0.7, -0.012, 0.035, 0.02, 0, 0.03, -0.04, -0.08, 0.05, 0, 0, 0, -0.03],
    [1],
  ],
  elephant: [
    [0],
    [0.33, -0.008, 0.012, 0.022, 0, 0, 0.05, 0.12, 0.014, 0, 0, -0.012, 0.02],
    [0.585, -0.012, 0.016, 0.01, 0, 0, -0.07, -0.16, 0.014, 0, 0, -0.012, 0],
    [0.66, -0.02, -0.03, -0.034, 0, 0, 0.03, 0.12, 0.014, 0, 0, -0.012, -0.03],
    [0.8, -0.008, -0.006, 0.006, 0, 0, 0.02, 0.03, 0.006, 0, 0, -0.006, 0],
    [1],
  ],
  panther: cat(0.49, 0.86, 0.13),
  tiger: cat(0.578, 0, 0.1),
  fox: [
    [0],
    [0.27, -0.022, -0.035, 0.15, -0.05, 0.12, 0.2, -0.28, 0.07, 0, 0, 0, 0.06],
    [0.54, 0.004, 0.01, -0.06, 0.03, -0.13, -0.32, -0.3, 0.012, 0, 0, 0, 0],
    [0.74, 0, 0.008, -0.05, 0.02, -0.1, -0.24, -0.22, 0.01, 0, 0, 0, -0.03],
    [1],
  ],
};
const flinch = [
  [0],
  [0.2, -0.032, -0.045, -0.06, -0.1, -0.06, -0.22, 0.3, 0, 0, 0, 0, 0.2],
  [0.48, -0.026, -0.02, 0.03, -0.05, 0.05, 0.12, 0.02, 0, 0, 0, 0, -0.07],
  [1],
];
const landing = [
  [0, -0.02, 0, 0.09, 0.05, 0.02, 0.1, -0.1],
  [0.2, -0.078, 0, 0.05, -0.1, 0.12, 0.28, 0.16],
  [0.52, 0.004, 0, -0.045, 0.02, -0.08, -0.2, 0.05],
  [0.78, -0.004, 0, 0.004, 0, 0.012, 0.03, -0.02],
  [1],
];
const collapse = [
  [0],
  [0.16, 0.004, -0.03, -0.07, -0.06, -0.06, -0.24, 0.12],
  [0.42, -0.1, 0.03, 0.2, 0.03, 0.12, 0.2, 0.18],
  [0.68, -0.15, 0.03, 0.1, -0.12, 0.16, 0.3, 0.06],
  [0.86, -0.15, 0.03, 0.03, -0.18, 0.14, 0.22, -0.1],
  [1, -0.15, 0.03, 0.03, -0.16, 0.12, 0.2, -0.06],
];
/** A heavy or armoured body shows less of a blow. */
const mass = { charger: 0.8, rhino: 0.6, elephant: 0.42 };

const still = {
  up: 0,
  on: 0,
  side: 0,
  pitch: 0,
  yaw: 0,
  roll: 0,
  pelvis: [0, 0, 0],
  chest: [0, 0, 0],
  neck: [0, 0, 0],
};

function acted(rows, t, gain) {
  const [up, on, pitch, pelvis, chest, neck, head, foreZ, foreY, foreTip, hindZ, twist] = keyed(rows, t).map(
    (v) => v * gain,
  );
  const w = twist ?? 0;
  return {
    ...still,
    up,
    on,
    pitch,
    roll: w * 0.25,
    pelvis: [pelvis, -w * 0.5, 0],
    chest: [chest, w * 0.7, w * 0.3],
    neck: [neck, w * 0.8, 0],
    head: [head, w * 0.4, -w * 0.4],
    fore: [foreZ ?? 0, foreY ?? 0, foreTip ?? 0],
    hind: [hindZ ?? 0, 0, 0],
  };
}

function gallop(key, t) {
  const { flex, pitch, bob, nod, roll } = nature[key];
  const [hind, fore] = supports(key);
  // Legs meet under the belly after the fore support, and the body is longest between the hind and the fore one.
  const gather = Math.cos(TAU * (t - (fore + hind + 1) / 2));
  const rise = Math.cos(TAU * (t - hind - 0.07));
  const lead = Math.sin(TAU * (t - hind));
  const tip = -pitch * rise;
  return {
    ...still,
    up: bob * gather + bob * 0.45 * Math.cos(2 * TAU * (t - fore - 0.2)) - bob * 1.15,
    on: 0.012 * Math.sin(TAU * (t - hind)),
    pitch: tip,
    yaw: 0.02 * lead,
    roll: roll * lead,
    pelvis: [-flex * (0.12 + gather), -0.05 * lead, 0],
    chest: [flex * (0.12 + 0.86 * gather), 0.05 * lead, 0],
    neck: [-tip * 0.8 - flex * 0.62 * gather + nod * Math.cos(TAU * (t - fore)), -0.04 * lead, 0],
    head: [-tip * 0.3 - flex * 0.3 * gather - nod * 0.7 * Math.cos(TAU * (t - fore - 0.08)), -0.02 * lead, 0],
  };
}

function amble(key, t) {
  const { pitch, bob, nod, roll } = nature[key];
  const side = Math.sin(TAU * (t + 0.17));
  const twice = Math.cos(2 * TAU * (t - 0.08));
  return {
    ...still,
    up: bob * twice - 0.006,
    side: 0.011 * side,
    pitch: pitch * twice,
    roll: roll * side,
    pelvis: [0, 0.03 * Math.cos(TAU * t), -0.02 * side],
    chest: [0, -0.03 * Math.cos(TAU * (t + 0.25)), -0.01 * side],
    neck: [nod * Math.cos(2 * TAU * (t - 0.16)), -0.05 * side, -0.02 * side],
    head: [nod * 0.7 * Math.cos(2 * TAU * (t - 0.22)), -0.03 * side, 0],
  };
}

function rest(key, t) {
  const { breath, shift, look } = nature[key];
  const air = 0.5 - 0.5 * Math.cos(TAU * t);
  const lean = Math.sin(TAU * t);
  // The head turns, waits, and turns back: a plain sine would read as a pendulum.
  const glance = Math.tanh(2.1 * Math.sin(TAU * (t - 0.08))) * look;
  const dip = Math.cos(2 * TAU * (t - 0.1));
  return {
    ...still,
    up: -0.004 - breath * 0.4 * (1 - air),
    side: shift * lean,
    roll: -shift * 1.6 * lean,
    pelvis: [0, 0.02 * lean, 0.045 * lean],
    chest: [-breath * 1.6 * air, 0.016 * lean, -0.02 * lean],
    neck: [breath * 1.4 * air + 0.03 * dip, glance * 0.45, 0],
    head: [0.026 * Math.cos(2 * TAU * (t - 0.2)), glance * 0.62, glance * 0.22],
  };
}

/** The trunk at time `t` of a clip, with `fall` for how far a dead body has rolled over. */
export function carriage(key, clip, t) {
  if (clip === 'Walk') return key === 'elephant' ? amble(key, t) : gallop(key, t);
  if (clip === 'Idle') return rest(key, t);
  if (clip === 'Attack') return acted(blows[key], t, 1);
  if (clip === 'Hit') return acted(flinch, t, mass[key] ?? 1);
  if (clip === 'Arrive') {
    const body = acted(landing, t, mass[key] ? 0.72 : 1);
    const shake = Math.sin(TAU * 3 * t) * crest(0.4, 0.6, 0.96, t) * (key === 'elephant' ? 0.05 : 0.13);
    body.neck[1] += shake * 0.6;
    body.head[2] += shake;
    return body;
  }
  const low = key === 'rhino' || key === 'elephant' ? 0.72 : 1;
  const body = acted(collapse, t, low);
  body.fall = smooth(0.4, 0.88, t) - 0.03 * Math.sin(Math.PI * smooth(0.86, 1, t));
  return body;
}
