// The great cast. The fire is drawn out of the floor into his chest, everything stops, and then the floor goes: a wave
// of lava runs to the rim, plates of ground flip up behind it, jets stand over the vents, and it all hangs before it
// falls. Every piece is placed from the cast's age.
import { BEAT } from '../data/caldera-beat.ts';
import { dice } from '../fx/cards.ts';
import { clamp, ease } from '../scar/gestures.ts';
import type { CalderaFire } from './caldera-fire.ts';
import { BLAST_REACH } from './caldera-marks.ts';
import { flight, gobs, PULL } from './thrown.ts';

const SPREAD = BEAT.rim - BEAT.burst;
/** Uneven vents: turn (rad), distance (share of the reach), height (m). */
const VENTS = [
  [0.35, 0.5, 8.5],
  [1.5, 0.74, 5.2],
  [2.25, 0.42, 6.4],
  [3.3, 0.8, 7.2],
  [4.05, 0.5, 4.6],
  [4.9, 0.7, 9.2],
  [5.75, 0.84, 5.6],
] as const;

/** Loose stones leave the floor while he draws breath, and stop in the air with everything else. */
function loosened(f: CalderaFire, age: number): void {
  const u = clamp((age - BEAT.inhale + 0.25) / (BEAT.hush - BEAT.inhale + 0.25));
  if (u <= 0 || age >= BEAT.burst) return;
  for (let i = 0; i < 46; i++) {
    const turn = i * 2.4;
    const r = BLAST_REACH * (0.18 + 0.74 * Math.sqrt(dice(i, 101))) * (1 - 0.1 * u * u);
    const p = f.at(Math.sin(turn) * r, Math.cos(turn) * r);
    const s = (0.18 + 0.5 * dice(i, 102) ** 3) * clamp(u * 5);
    const y = p.y + u * u * (0.5 + 2.1 * dice(i, 103));
    f.rock.push(p.x, y, p.z, s, s, s, turn + u, u * 2 * dice(i, 104), u, 0.5 * u);
  }
}

/** Slabs of the floor, torn up as the wave passes: they flip outwards, hang, slam down and sink into the melt. */
function plates(f: CalderaFire, age: number): void {
  const sink = ease(clamp((age - 3.1) / 0.6));
  for (let i = 0; i < 84; i++) {
    const turn = i * 2.39996;
    const share = 0.17 + 0.8 * Math.sqrt((i + 0.5) / 84);
    const a = age - BEAT.burst - share * SPREAD;
    if (a <= 0) continue;
    const big = 0.7 + 1.9 * dice(i, 111) ** 2;
    const lift = 5.2 + 5.6 * dice(i, 112);
    const t = Math.min(flight(a), (2 * lift) / PULL);
    const down = (2 * lift) / PULL <= flight(a);
    const r = share * BLAST_REACH + t * (0.6 + 1.7 * dice(i, 113));
    const p = f.at(Math.sin(turn) * r, Math.cos(turn) * r);
    const y = p.y + lift * t - 0.5 * PULL * t * t + 0.05 - sink * 0.6;
    const flip = (down ? 0.16 : 1) * t * (2.6 + 2.6 * dice(i, 114));
    const tilt = (dice(i, 115) - 0.5) * (down ? 0.5 : 1.3);
    const heat = Math.max(0, 1 - a * 0.42);
    const s = 1 - sink * 0.5;
    f.crust.push(p.x, y, p.z, big * 1.5 * s, big * 1.5, big * 1.6 * s, f.yaw + turn, flip, tilt, heat);
  }
}

function wave(f: CalderaFire, age: number): void {
  const a = age - BEAT.burst;
  const front = clamp(a / SPREAD);
  const { x, z } = f.at(0, 0);
  const crest = { x, z, yaw: f.yaw, run: 0 };
  const r = 1 + (BLAST_REACH - 2.1) * front;
  f.melt.curtain({ ...crest, rx: r, rz: r, high: 3.9, out: 1.9, age: a, rise: 0.16, hang: 0.4, fall: 0.5, seed: 3 });
  const s = 0.6 + BLAST_REACH * 0.52 * clamp((a - 0.05) / SPREAD);
  f.melt.curtain({
    ...crest,
    rx: s,
    rz: s,
    high: 2.7,
    out: 1.1,
    age: a - 0.05,
    rise: 0.2,
    hang: 0.3,
    fall: 0.45,
    seed: 17,
  });
}

function jets(f: CalderaFire, age: number): void {
  VENTS.forEach(([turn, share, high], k) => {
    const a = age - BEAT.burst - share * SPREAD * 0.8;
    const x = Math.sin(turn) * share * BLAST_REACH;
    const z = Math.cos(turn) * share * BLAST_REACH;
    const p = f.at(x, z);
    const r = 0.34 + high * 0.035;
    const at = { x: p.x, z: p.z, yaw: turn, run: 0, seed: k * 9.1 };
    f.melt.curtain({ ...at, rx: r, rz: r, high, out: high * 0.17, age: a, rise: 0.2, hang: 0.32, fall: 0.62 });
    gobs(f, x, z, a, 15, high, k);
  });
}

/** Dust shoved out behind the wave, then ash that takes its time coming down. */
function ash(f: CalderaFire, age: number): void {
  const a = age - BEAT.burst;
  for (let i = 0; i < 40; i++) {
    const turn = i * 2.4;
    const share = 0.25 + 0.72 * dice(i, 131);
    const own = a - share * SPREAD;
    const r = share * BLAST_REACH + own * 0.8;
    const p = f.at(Math.sin(turn) * r, Math.cos(turn) * r);
    f.smoke(p.x, p.y + 0.5 + own * (0.5 + 1.2 * dice(i, 132)), p.z, 2 + own * 1.6, i * 1.7, own / 1.9);
  }
  for (let i = 0; i < 90; i++) {
    const own = a - 0.25 - 0.5 * dice(i, 133);
    if (own <= 0) continue;
    const r = BLAST_REACH * Math.sqrt(dice(i, 134));
    const p = f.at(Math.sin(i * 2.4) * r + Math.sin(own * 2 + i) * 0.4, Math.cos(i * 2.4) * r);
    const h = 5.5 * (0.4 + 0.6 * dice(i, 135)) - own * 2.1;
    if (h > 0) f.spark(p.x, p.y + h, p.z, 0.08, 1.5 * clamp(h) * clamp(own * 4), 0.3);
  }
}

/** Draws the cast `age` seconds in, and its warning. */
export function drawEruption(f: CalderaFire, age: number): void {
  const [zone] = f.scorch.zones;
  zone.set(0, 0, BLAST_REACH, 0);
  // the glow runs out to the rim, is sucked back to him, and the danger line alone stays lit through the stop
  const reach = clamp(age / BEAT.inhale) * (1 - 0.88 * f.hush);
  zone.tell(reach, Math.min(age * 2.6, 1 - (age - BEAT.burst) / SPREAD));
  loosened(f, age);
  if (age <= BEAT.burst) return;
  wave(f, age);
  jets(f, age);
  plates(f, age);
  ash(f, age);
}
