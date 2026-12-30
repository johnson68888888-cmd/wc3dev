// How a body of the factions stands and walks: breath, the weight that goes from leg to leg, hips that swing with the
// leg and shoulders and arms that answer them from the other side.
import { crest, smooth, TAU } from '../companions/skeleton.mjs';
import { shifted } from './tracks.mjs';

const wave = (t, late = 0, times = 1) => Math.sin(TAU * (times * t - late));

/**
 * `calm`: { breath, sway, glance, arms } — how deep it breathes, how far its weight goes over, how far it looks about,
 * and how far its arms ride along. The feet do not move.
 */
export function stand(stance, calm, t) {
  const { breath = 1, sway = 1, glance = 1, arms = 1 } = calm;
  const air = 0.5 - 0.5 * Math.cos(TAU * t);
  const over = wave(t);
  const look = Math.tanh(1.8 * wave(t, 0.12));
  const lift = 0.012 * arms * (0.5 - 0.5 * Math.cos(TAU * (t - 0.07)));
  const more = {
    hips: [0.011 * sway * over, -0.006 * breath * (1 - air), 0.003 * sway * wave(t, 0.1)],
    lean: [0.006 * breath * air, 0.025 * sway * over, -0.012 * sway * over],
    waist: [-0.012 * breath * air, -0.018 * sway * wave(t, 0.03), 0.012 * sway * over],
    chest: [-0.034 * breath * air, -0.024 * sway * wave(t, 0.06), 0.008 * sway * wave(t, 0.05)],
    head: [0.026 * breath * air, 0.2 * glance * look, 0.02 * sway * wave(t, 0.1)],
    handL: [0.004 * arms, lift, 0.01 * arms * wave(t, 0.14)],
    handR: [-0.004 * arms, lift, -0.01 * arms * wave(t, 0.14)],
  };
  if (stance.held) {
    more.held = [0.003 * arms * over, lift, 0.004 * arms * wave(t, 0.1)];
    more.aim = [0.02 * arms * wave(t, 0.12), 0, 0.014 * arms * over];
  }
  return shifted(stance, more);
}

/** Forward, up, aside, toes down and toes out of a foot. It lands on the heel and leaves over the ball. */
function tread(g, t, s) {
  const u = (t + (s === 'L' ? 0 : 0.5)) % 1;
  const plant = g.plant ?? 0.6;
  const v = Math.max(0, (u - plant) / (1 - plant));
  const lift = Math.sin(Math.PI * v) ** 2;
  const off = smooth(plant - 0.2, plant, u) * (1 - smooth(0, 0.35, v));
  const heel = crest(0.45, 0.94, 1.0001, v) + (u < 0.1 ? 1 - smooth(0, 0.1, u) : 0);
  const z = g.step * (plant / 2 - u + smooth(0, 1, v));
  const tip = (g.push ?? 0.55) * off - (g.heel ?? 0.28) * Math.min(1, heel) * (v > 0 || u < 0.1 ? 1 : 0);
  // On a turned-up heel the ankle comes down behind it.
  return [z, g.lift * lift + 0.012 * Math.max(0, -tip), g.wide ?? 0, tip, g.out ?? 0];
}

/** How a body walks that says nothing about it. */
const HABIT = {
  plant: 0.6,
  arms: 0.1,
  raise: 0.03,
  hang: 0,
  roll: 0.014,
  bounce: 0.012,
  sink: 0.012,
  stoop: 0.05,
  hips: 0.1,
  tilt: 0.03,
  chest: 0.13,
  carry: [0.2, 0.3, 0.2],
  dip: 1,
};
/** `g`: step (share of the height one foot covers in a round), lift, plant, bounce, roll, hips, chest, arms, bend. */
export function walk(stance, g, t) {
  const own = { ...HABIT, ...g };
  const L = Math.cos(TAU * (t + 0.02));
  const late = Math.cos(TAU * (t - 0.04));
  const plant = own.plant;
  // Most of the weight is over the left foot in the middle of its stand.
  const weight = Math.cos(TAU * (t - plant / 2));
  const twice = Math.cos(2 * TAU * (t - plant / 2));
  const arms = own.arms;
  const swing = (k) => {
    const f = -k * late;
    return [0, own.raise * Math.max(0, f) + 0.006 * Math.abs(f), arms * (f + own.hang)];
  };
  const more = {
    hips: [own.roll * weight, own.bounce * (twice - 1) - own.sink, 0.004 * twice],
    lean: [own.stoop * 0.5, -own.hips * L, own.tilt * weight],
    waist: [own.stoop * 0.4, own.hips * 0.6 * L, -0.6 * own.tilt * weight],
    chest: [own.stoop * 0.4 - 0.015 * twice, own.chest * late + own.hips * 0.3 * L, 0],
    head: [-own.stoop + 0.015 * twice, -own.chest * 0.8 * late, -0.3 * own.tilt * weight],
    handL: swing(1),
    handR: swing(-1),
  };
  if (stance.held) {
    more.held = own.carry.map((k, i) => k * [0.03 * weight, 0.02 * twice, -arms * -late][i]);
    more.aim = [0.05 * own.dip * twice, 0, 0.02 * weight];
  }
  const out = shifted(stance, more);
  for (const s of ['L', 'R']) {
    const f = tread(g, t, s);
    out[`foot${s}`] = [f[0], f[1], stance[`foot${s}`][2] + f[2], f[3], stance[`foot${s}`][4] + f[4]];
  }
  return out;
}
