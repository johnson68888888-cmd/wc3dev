// What the black sun does where it goes in: three broad waves of eclipse fire, each pushing the last one outwards and
// curling over, the turf thrown up at their feet, and the heavy drops that come off their crests.
import { BLACK_SUN } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { gobs } from '../fx/thrown.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import { inLight } from './fusion-show.ts';
import type { Loom } from './loom.ts';
import { castAhead, easedTo, HUES, type SignShow } from './spells.ts';

type S = Parameters<SignShow>[1];
const FULL = Math.PI * 2;
/** Of each wave: when it rises, from where to where it runs, how high it stands and how far its crest is thrown. */
const WAVES = [
  { at: 0, from: 3, to: 7.5, high: 9.5, out: 3.6 },
  { at: 0.17, from: 6, to: 11.5, high: 7.2, out: 4.4 },
  { at: 0.36, from: 9.5, to: 15.2, high: 4.8, out: 3.6 },
] as const;
const ran = (b: number): number => 1 - Math.exp(-3.2 * b);

export function sunWaves(l: Loom, s: S, a: number): void {
  if (a > 3.2) return;
  const { x, z, seed } = s;
  const { fire } = l.eclipse;
  for (const [k, w] of WAVES.entries()) {
    const b = a - w.at;
    if (b <= 0) continue;
    const r = w.from + (w.to - w.from) * ran(b);
    const own = { x, z, yaw: 0, run: 0, rise: 0.18, hang: 0.26, fall: 0.62 };
    fire.curtain({ ...own, rx: r, rz: r, high: w.high, out: w.out, age: b, seed: seed + k * 3 });
    // a lower one just inside gives the wave a back
    fire.curtain({
      ...own,
      ...{ rx: r * 0.84, rz: r * 0.84, high: w.high * 0.6, out: w.out * 0.7, age: b - 0.06, seed: seed + k * 3 + 1 },
    });
    turf(l, s, b, k, r, w.to);
  }
  l.storm.fire.stand(x, z, 0);
  const on = { at: (dx: number, dz: number) => l.storm.fire.at(dx, dz), melt: fire };
  gobs(on, 0, 0, a, 40, 12, seed);
  for (let i = 0; i < 7; i++) {
    const turn = (i / 7) * FULL;
    gobs(on, Math.cos(turn) * 7.5, Math.sin(turn) * 7.5, a - 0.14, 15, 7, seed + i);
  }
  pool(l, s, a);
}
/** Turf breaks at the foot of a wave and is laid over by it; none in a lane. */
function turf(l: Loom, s: S, b: number, k: number, r: number, reach: number): void {
  const many = 16 + k * 9;
  for (let i = 0; i < many; i++) {
    const j = s.seed + k * 61 + i;
    const turn = ((i + 0.6 * dice(j, 1301)) / many) * FULL;
    const far = reach * (0.8 + 0.24 * dice(j, 1302));
    const [f, w] = [Math.cos(turn) * far, Math.sin(turn) * far];
    if (inLight(w, 1.1)) continue;
    const [x, z] = castAhead(s, f, w);
    const outward = Math.atan2(z - s.z, x - s.x);
    crustPlate(l.storm, x, z, outward + 0.7 * (dice(j, 1303) - 0.5), b - 0.05, 1.3 + 1.5 * dice(j, 1304), j, 0.16, 0.5);
    if (i % 3 || b > 0.9) continue;
    const [dx, dz] = [s.x + Math.cos(outward) * (r + 1.2), s.z + Math.sin(outward) * (r + 1.2)];
    l.storm.dust(dx, groundY(dx, dz) + 0.6 + b, dz, 2.4 + 2 * b, j, 0.12 + 0.88 * (b / 0.9), [0.2, 0.15, 0.13]);
  }
}
/** The hole goes on burning low, a ring of embers round it like the last of an eclipse. */
function pool(l: Loom, s: S, a: number): void {
  const on = easedTo(a, 0.5, 0.9) * (1 - easedTo(a, 2.4, 3.2));
  if (on <= 0) return;
  for (let i = 0; i < 40; i++) {
    const turn = (i / 40) * FULL + a * 0.25;
    const r = BLACK_SUN.r * 0.27 + 0.35 * Math.sin(i * 2.3);
    const [x, z] = [s.x + Math.cos(turn) * r, s.z + Math.sin(turn) * r];
    const beat = 0.6 + 0.4 * Math.sin(a * 5 + i * 1.9);
    l.glint([x, groundY(x, z) + 0.25 + 0.5 * ((a * 0.7 + dice(i, 1311)) % 1), z], 0.7, HUES.sun, 1.1 * on * beat);
  }
}
