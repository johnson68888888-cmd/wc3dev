// Bare-handed casts on the same two-bone solver as the trident. All beats are relative to first contact.
import { MathUtils, Vector3 } from 'three';

const { smoothstep: ease } = MathUtils;
const v = (...args) => new Vector3(...args);
const sides = ['l', 'r'];

function slam(t, { stance, leg, arm, garment, row }) {
  const dip = ease(t, -row.hit, row.launch - 0.09) - ease(t, row.launch - 0.09, row.launch + 0.065);
  const flight = ease(t, row.launch, -0.45) - ease(t, -0.26, -0.012);
  const rise = ease(t, row.launch - 0.09, -0.38);
  const swing = ease(t, -0.26, -0.018);
  const strike = ease(t, -0.19, -0.011) - ease(t, 0.22, 1.06);
  const back = ease(t, 0.13, 1.08);
  const jolt = Math.sin(31 * t) * Math.exp(-10 * Math.max(0, t)) * ease(t, -0.021, 0.03);
  stance(
    0.944 - dip * 0.23 - strike * 0.517 - flight * 0.086 + jolt * 0.031 + 0.012 * Math.sin(4 * t) * back,
    0.15 + dip * 0.57 - 0.48 * flight + 1.37 * strike + 0.067 * jolt,
    -0.09 - flight * 0.26 + 0.12 * strike,
    -0.08,
    0.079 * strike - 0.051 * dip,
  );
  for (const s of sides) {
    const sign = s === 'l' ? 1 : -1;
    const rear = s === 'r';
    const foot = v(sign * 0.245, 0.185 + flight * (rear ? 0.34 : 0.52), 0.02 + sign * (0.173 + flight * 0.31));
    leg(s, foot, flight * (rear ? 1.26 : 0.51));
    const fist = v(0.356 * sign, 1.05 - 0.26 * dip, 0.27 - 0.53 * dip);
    fist.lerp(v(sign * 0.184, 2.099, -0.215), rise);
    fist.lerp(v(sign * 0.216, (rear ? 0.157 : 0.171) + 0.015 * jolt, 0.686), swing);
    fist.lerp(v(sign * 0.37, 0.93 + 0.02 * Math.cos(4 * t), 0.24), back);
    arm(s, fist, -0.47 - 2.12 * (rise - swing) + 0.29 * strike, sign * -0.26, -0.68);
  }
  garment.pose(t, flight * 0.74, strike * 1.29 + dip * 0.52);
}

function drawChain(t, { stance, leg, arm, garment, row }) {
  const wind = ease(t, -0.96, -0.616) - ease(t, -0.59, row.launch + 0.06);
  const cast = ease(t, -0.61, row.launch + 0.02);
  const tense = ease(t, 0.01, row.after[0]);
  const wrench = ease(t, row.after[0] - 0.05, row.after[0] + 0.39);
  const up = ease(t, row.after[1] - 0.17, row.after[1] + 0.74);
  const lead = cast - wrench;
  const pull = wrench - up;
  const bend = 0.116 * wind + lead * (0.079 + 0.092 * tense) + pull * 0.159;
  const breath = Math.sin(t * 4) * up;
  stance(
    0.945 - bend + 0.014 * breath,
    0.14 + lead * (0.23 + 0.09 * tense) - 0.254 * pull,
    -0.26 - 0.95 * wind + 0.78 * lead - 0.82 * pull,
    -0.18 + 0.28 * lead - 0.23 * pull,
    0.118 * lead - 0.092 * pull,
  );
  leg('l', v(0.21, 0.185, 0.39), 0);
  leg('r', v(-0.22, 0.184 + 0.042 * lead, -0.352), 0.23 * lead);
  const right = v(-0.33, 1.04, 0.29).lerp(v(-0.566, 1.764, -0.42), wind);
  right.lerp(v(-0.142, 1.279 - 0.121 * tense, 0.96), cast);
  right.lerp(v(-0.423, 0.966, -0.321), wrench).lerp(v(-0.39, 0.91 + breath * 0.021, 0.21), up);
  arm('r', right, -1.042 - 0.61 * wind + 0.53 * wrench, -0.063);
  const left = v(0.281, 1.06, 0.43).lerp(v(0.226, 1.366, 0.751), wind);
  left.lerp(v(0.495, 1.23, -0.21), cast).lerp(v(0.041, 1.135, 0.684), tense);
  left.lerp(v(0.226, 1.117, 0.32), wrench).lerp(v(0.341, 0.92 + breath * 0.018, 0.21), up);
  arm('l', left, -0.769 - 0.33 * tense + 0.75 * up, 0.07);
  garment.pose(t, 0.26 * (lead + pull), 0.27 * pull);
}

function openHand(key, sign, pulse) {
  if (key === 'aegis') return sign > 0 ? v(0.245, 1.671, 0.787 - 0.24 * pulse) : v(-0.245, 1.157, 0.414);
  if (key === 'gravity') return v(0.701 * sign, 1.59 + sign * 0.12, 0.457);
  return v(0.599 * sign, 1.297 + sign * 0.12 + pulse * 0.17, 0.457);
}

function invoke(t, { key, row, stance, arm, leg, garment }) {
  const well = key === 'gravity';
  const shield = key === 'aegis';
  const plant = key === 'bloom';
  const lift = ease(t, -row.hit, -0.25);
  const release = ease(t, -0.222, 0.062);
  const last = row.after.at(-1);
  const close = well ? ease(t, last - 0.675, last - 0.094) : 0;
  const strike = ease(t, last - 0.151, last + 0.073);
  const down = ease(t, last + 0.073, last + 0.92);
  const pulse = row.after.reduce((s, at) => s + Math.exp(-(((t - at - 0.057) * 11) ** 2)), 0);
  const held = release - down;
  const breathe = Math.sin(4.1 * t);
  const recoil = shield ? pulse : 0;
  const dip = 0.151 * (lift - release) + recoil * 0.096 + (close - (well ? strike : 0)) * 0.088;
  const lean = 0.144 + (plant ? 0.37 : -0.21) * (lift - release) - 0.116 * held + (well ? 0.42 : 0) * (strike - down);
  const twist = -0.28 + 0.29 * held - (shield ? held * 0.68 : 0);
  stance(0.94 - dip + 0.013 * breathe, lean - 0.19 * recoil, twist, -0.23, -0.073 * recoil);
  leg('l', v(0.228, 0.185, 0.255), 0);
  leg('r', v(-0.238, 0.183, -0.22), 0);
  for (const s of sides) {
    const sign = s === 'l' ? 1 : -1;
    const rest = v(sign * 0.371, 0.941 + breathe * 0.02, 0.21);
    const armAt = rest.clone().lerp(v(0.148 * sign, plant ? 0.69 : 1.238, 0.46), lift);
    const open = openHand(key, sign, pulse);
    open.y += 0.056 * breathe;
    armAt.lerp(open, release).lerp(v(0.141 * sign, 1.43, 0.46), close);
    if (well) armAt.lerp(v(0.311 * sign, 1.23, 0.94), strike);
    armAt.lerp(rest, down);
    arm(s, armAt, -0.35 - lift * 0.51 - held * 0.61 + down * 0.51, -sign * 0.27);
  }
  garment.pose(t, 0.189 * held, 0.18 * pulse);
}

export function forms(casts, solver) {
  const clips = {};
  for (const key of ['quake', 'gravity', 'aegis', 'bloom', 'chains']) {
    const row = casts[key];
    const rig = { ...solver, key, row };
    const animate = key === 'quake' ? slam : key === 'chains' ? drawChain : invoke;
    const end = row.after.at(-1) + 1.07;
    const act = key === 'quake' ? 112 : key === 'chains' ? 114 : 94;
    clips[key] = [(t) => animate(t, rig), -row.hit, end, act];
    clips[`${key}Rest`] = [(t) => animate(t, rig), end, row.life - row.hit, 23];
  }
  return clips;
}
