// Horde combat • timing
import { bossBook } from './stage.mjs';

const limit = (x) => Math.max(0, Math.min(1, x));

const soft = (x) => limit(x) ** 2 * (3 - 2 * limit(x));

// Remap the existing one-handed Cast, preserving its wrist, grip and planted feet.
// The long hang is at full extension. The last part of the arc crosses the ground at impact.
const eclipseKeys = [
  [0, 0],
  [0.65, 0.119],
  [1.13, 0.194],
  [1.74, 0.236],
  [2.47, 0.26],
  [2.76, 0.282],
  [2.88, 0.384],
  [2.946, 0.424],
  [3.022, 0.45],
  [bossBook.F02.R.impact, bossBook.F02.R.hit],
  [3.185, 0.478],
  [3.55, 0.547],
  [4.18, 0.647],
  [4.53, 0.714],
  [5.11, 0.83],
  [6, 1],
];

function eclipsePhase(t) {
  for (let j = 1; j < eclipseKeys.length; j++) {
    const [b, y] = eclipseKeys[j];
    if (t > b) continue;
    const [a, x] = eclipseKeys[j - 1];
    const f = limit((t - a) / (b - a));
    return x + (y - x) * (f + (soft(f) - f) * (b <= 2.76 || a >= 3.1 ? 0.58 : 0.04));
  }
  return 1;
}

// Raise, stagger the three necks, hold the intake, recoil, then drive the jaws forward again.
const wyrmKeys = [
  [0, 0],
  [0.66, 0.139],
  [1.18, 0.2],
  [1.74, 0.253],
  [2.03, 0.33],
  [2.41, Math.LOG10E],
  [2.82, 0.503],
  [3.35, 0.55],
  [3.92, 0.637],
  [4.29, 0.729],
  [4.54, 0.802],
  [4.78, 0.809],
  [4.91, Math.SQRT1_2],
  [5.1, 0.555],
  [5.23, 0.494],
  [5.51, 0.52],
  [6.16, 0.76],
  [7, 1],
];

function wyrmPhase(seconds) {
  for (let i = 1; i < wyrmKeys.length; i++) {
    const [end, b] = wyrmKeys[i];
    if (seconds > end) continue;
    const [begin, a] = wyrmKeys[i - 1];
    const f = limit((seconds - begin) / (end - begin));
    return a + (b - a) * (0.58 * f + 0.42 * soft(f));
  }
  return 1;
}

// Lift both arms, cast, keep the web under load, then throw the arms back on the last pull.
function silkPhase(s, t) {
  const keys = [
    [0, 0],
    [0.94, 0.31],
    [s.release, 0.406],
    [1.47, 0.508],
    [s.catchAt, 0.58],
    [s.tighten, 0.686],
    [3.87, 0.632],
    [s.snap - 0.19, 0.566],
    [s.snap, 0.813],
    [4.64, 0.857],
    [s.seconds, 1],
  ];
  for (let i = 1; i < keys.length; i++) {
    const [end, b] = keys[i];
    if (t <= end) {
      const [begin, a] = keys[i - 1];
      return a + (b - a) * soft(limit((t - begin) / (end - begin)));
    }
  }
  return 1;
}

/** A technique's own keys: eased between holds, straight through a blow. */
function beatPhase(keys, seconds) {
  for (let i = 1; i < keys.length; i++) {
    const [end, b] = keys[i];
    if (seconds > end) continue;
    const [begin, a] = keys[i - 1];
    const f = limit((seconds - begin) / (end - begin));
    const quick = Math.abs(b - a) / (end - begin) > 0.7;
    return a + (b - a) * (quick ? f * f * (2 - f) : soft(f));
  }
  return keys.at(-1)[1];
}

function castPhase(c, seconds) {
  if (c.beat) return beatPhase(c.beat, seconds);
  if (c.silk) return silkPhase(c.skill, seconds - c.start);
  // a skill of an elite or a troop is written without a start: it begins with its cast
  const u = limit((seconds - (c.start ?? 0)) / c.duration);
  if (c.wyrm) return wyrmPhase(seconds - c.start);
  if (c.eclipse) return eclipsePhase(seconds - c.start);
  if (!c.raise) return u;
  const peak = c.peak;
  if (u < 0.37) return (peak - 0.026) * soft(u / 0.37);
  if (u < 0.57) return peak - 0.026 + 0.026 * soft((u - 0.37) / 0.2);
  return peak * (1 - soft((u - 0.57) / 0.43));
}

function trialSocket(track, index, name, u) {
  const data = track[index][name];
  const f = limit(u) * (data.length / 3 - 1);
  const i = Math.floor(f) * 3;
  return [0, 1, 2].map((j) => data[i + j] + ((data[i + j + 3] ?? data[i + j]) - data[i + j]) * (f % 1));
}

// Sample the cast directly so loops, pauses and reverse seeks give identical amounts of captured light.
const smooth = (x) => {
  const a = Math.max(0, Math.min(1, x));
  return a * a * (3 - 2 * a);
};

const soulCount = 72;

function soulFlight(s, i) {
  const f = i / (soulCount - 1);
  const wave = Math.floor(i / 12) / 5;
  const end = s.drawAt + 0.51 + (s.burstAt - s.drawAt - 0.78) * (0.77 * (1 - (1 - f) ** 1.48) + 0.23 * wave);
  const duration = 0.51 - 0.21 * f + 0.069 * Math.sin(2.4 * i);
  return { end, duration, start: end - duration };
}

function soulCharge(s, t) {
  const age = t - s.burstAt;
  let eaten = 0;
  for (let i = 0; i < soulCount; i++) eaten += smooth((t - soulFlight(s, i).end + 0.045) / 0.09);
  const feed = eaten / soulCount;
  const crush = smooth((age + 0.215) / 0.174);
  const radius = (0.34 + 1.94 * feed) * (1 - 0.79 * crush) * smooth((t - s.drawAt + 0.21) / 0.43);
  return { feed, crush, radius: age >= 0 ? 0 : radius };
}

// One continuous cast. The beam front travels only once, then follows the rising core.
function wingSpan(s, t) {
  const age = t - s.burstAt;
  const fold = smooth((t - s.drawAt) / 0.96) * (1 - smooth((age + 0.95) / 0.77));
  return smooth((t - 0.37) / 1.14) * (1 - 0.12 * fold) * (1 - smooth((age - 0.12) / 0.76));
}

function breathChannel(s, i, t) {
  const from = s.emit + i * s.gap;
  const age = t - s.burstAt;
  const front = Math.min(1, Math.max(0, (t - from) / s.travel));
  const surge = smooth((age + 0.54) / 0.46);
  const feed = smooth((t - s.drawAt - 0.12) / 0.59) * (1 - surge);
  const end = 1 - smooth((age - 0.05) / 0.31);
  const gain = smooth((t - from) / 0.17) * (1 - 0.32 * feed) * end;
  const mouth = smooth((t - 0.23 - 0.27 * i) / (from - 0.38 - 0.27 * i)) * (1 - 0.36 * feed) * end;
  return { front, gain, mouth, width: gain * (1.11 + 0.37 * surge) };
}

function silkLift(id) {
  return 1.46 + 0.26 * (id % 3);
}

export { breathChannel, castPhase, eclipsePhase, silkLift, soulCharge, soulCount, soulFlight, trialSocket, wingSpan };
