// The three casts, in metres round the mountain lord. Every piece is placed from the cast's own age, so pausing,
// looping and dragging backwards agree; what it does to the ground is left in the heat field and cools there.
import { CAST_TIME, RIFT, type Spell } from '../data/caldera.ts';
import { dice } from '../fx/cards.ts';
import { gobs, throwRock, throwSparks } from '../fx/thrown.ts';
import { clamp, ease, heave } from '../scar/gestures.ts';
import { drawBarrage } from './barrage.ts';
import type { CalderaFire } from './caldera-fire.ts';
import { RIFT_AREA } from './caldera-marks.ts';
import { drawEruption } from './eruption.ts';

/** Slabs sink back before the next clip starts. */
const SINK = { from: 0.8, over: 0.16 };

// ── Fissure: the floor splits from the fist outwards; slabs heave up on both lips of a molten cut ──

function slabs(f: CalderaFire, age: number, phase: number) {
  const down = ease(clamp((phase - SINK.from) / SINK.over));
  for (let i = 0; i < 52; i++) {
    const side = i & 1 ? 1 : -1;
    const row = (i >> 1) % 13;
    const outer = i >= 26;
    const at = (row + 0.25 + 0.6 * dice(i, 31)) / 13.4;
    const a = age - at * RIFT.travel * CAST_TIME.Fissure;
    if (a <= 0) continue;
    const big = outer ? 0.55 : 1;
    const high = (0.8 + 1.7 * dice(i, 32) ** 1.5) * big;
    const rise = heave(clamp(a / 0.2)) * (1 - down);
    const off = side * (outer ? 1.34 + 0.4 * dice(i, 33) : 0.66 + 0.34 * dice(i, 33));
    const p = f.at(RIFT_AREA.x + off, RIFT_AREA.z + at * RIFT_AREA.long);
    const lean = -side * (0.36 + 0.5 * dice(i, 34)) * rise;
    const yaw = f.yaw + (dice(i, 35) - 0.5) * 1.5;
    const wide = (0.8 + 0.9 * dice(i, 36)) * big;
    const heat = 0.95 * Math.exp(-a * 1.1);
    const y = p.y - high * 0.62 + high * 0.92 * rise;
    f.crust.push(p.x, y, p.z, high * 2, wide * 2, wide * 1.7, yaw, (dice(i, 37) - 0.5) * 0.9, lean + Math.PI / 2, heat);
  }
}

/** Lava stands up out of the cut as it opens, throws itself off both lips and drops back into the trench. */
function riftMelt(f: CalderaFire, age: number, phase: number) {
  const run = RIFT.travel * CAST_TIME.Fissure;
  const long = RIFT_AREA.long / 2;
  const mid = f.at(RIFT_AREA.x, RIFT_AREA.z + long);
  const wall = { x: mid.x, z: mid.z, yaw: f.yaw, rz: long - 0.15, run };
  f.melt.curtain({ ...wall, rx: 0.3, high: 4.1, out: 1.05, age, rise: 0.15, hang: 0.24, fall: 0.5, seed: 5 });
  f.melt.curtain({
    ...wall,
    rx: 0.14,
    high: 2.3,
    out: 0.4,
    age: age - 0.38,
    rise: 0.2,
    hang: 0.15,
    fall: 0.6,
    seed: 21,
  });
  const fade = 1 - clamp((phase - 0.74) / 0.22);
  for (let i = 0; i < 24; i++) {
    const at = (i + dice(i, 41)) / 24;
    const a = age - at * run;
    if (a <= 0) continue;
    const x = RIFT_AREA.x + (dice(i, 44) - 0.5) * 0.8;
    const z = RIFT_AREA.z + at * RIFT_AREA.long;
    const p = f.at(x, z);
    const h = (0.4 + 0.9 * dice(i, 43)) * clamp((a - 0.5) * 3) * fade;
    f.hearth(p.x, p.y - 0.2, p.z, h * 1.4, 0.9 + h * 0.5, i * 3.1, 0.35);
    if (i % 2 === 0) f.smoke(p.x, p.y + 1 + a * 2.1, p.z, 1.4 + a * 1.5, i, a / 1.7);
    if (i % 3) continue;
    f.plume(p.x, p.y, p.z, 1.6 + 2.2 * clamp(a * 4), 1.7, i * 1.7, a / 0.8);
    gobs(f, x, z, a, 9, 3.6, i);
    throwRock(f, x, z, a, 3, 0.5, 2.6, i);
    throwSparks(f, x, z, a, 7, 3.4, i);
  }
}

/** Draws the cast `phase` of the way through, and its warnings on the ground. */
export function drawCast(f: CalderaFire, spell: Spell | undefined, phase: number): void {
  const [one, two, three] = f.scorch.zones;
  one.tell(0, 0);
  two.tell(0, 0);
  three.tell(0, 0);
  if (!spell) return;
  const length = CAST_TIME[spell];
  if (spell === 'Fissure') {
    const t = (phase - RIFT.start) / RIFT.travel;
    one.set(RIFT_AREA.x, RIFT_AREA.z + RIFT_AREA.long / 2, RIFT_AREA.half, RIFT_AREA.long / 2);
    one.tell(phase / RIFT.start, Math.min(phase * 9, 1.5 - t));
    const age = t * RIFT.travel * length;
    if (age > 0) {
      slabs(f, age, phase);
      riftMelt(f, age, phase);
    }
  } else if (spell === 'Barrage') {
    drawBarrage(f, phase);
  } else {
    drawEruption(f, phase * length);
  }
}
