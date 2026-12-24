// The last blow of the annihilation tower: what its beam ploughed glows hotter and hotter, then crystal of the
// cannon's own kind bursts out of the whole furrow at once, stands for a moment and flies to pieces.
import { BLADE } from '../data/arcane-lab.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { rubble } from './debris.ts';
import type { Loom } from './loom.ts';
import { dustWave, easedTo, flash, HUES, jar, type SignShow, span, starburst } from './spells.ts';
import { sweepAt } from './spire-acts.ts';

type S = Parameters<SignShow>[1];
const SPEARS = 39;
const STANDS = 0.62;
/** A place on the furrow: `u` -1..1 along it, `out` metres beyond it. */
function along(s: S, u: number, out: number): { x: number; y: number; z: number; way: number } {
  const way = s.yaw + sweepAt(s.size, 1) * u;
  const d = s.size + out;
  const [x, z] = [s.x + Math.sin(way) * d, s.z + Math.cos(way) * d];
  return { x, y: groundY(x, z), z, way };
}
/** The furrow draws its light together before it goes up. */
const swelling: SignShow = (l, s, a) => {
  if (a > BLADE.hold) return;
  const u = a / BLADE.hold;
  jar(0, 0.05 * u);
  for (let k = 0; k < 13; k++) {
    const { x, y, z } = along(s, (k - 6) / 6, 0);
    l.storm.glow(x, y + 0.5, z, 1.5 + 3 * u * u, HUES.arcane, 0.25 + 0.75 * u * u);
    for (let j = 0; j < 4; j++) {
      const v = (a * 3.2 + dice(k * 4 + j, 811)) % 1;
      const turn = dice(k * 4 + j, 812) * 6.283;
      const r = 3.4 * (1 - v);
      l.glint([x + Math.cos(turn) * r, y + 0.2 + 2.2 * (1 - v), z + Math.sin(turn) * r], 0.8, HUES.arcane, 1.5 * v);
    }
  }
};
/** One spear of crystal: up in a blink, leaning away from the tower, whole until it breaks. */
function spear(l: Loom, s: S, k: number, a: number): void {
  const d = (n: number): number => dice(k + s.seed, 820 + n);
  const age = a - 0.05 * d(1);
  if (age <= 0 || age > STANDS) return;
  const row = k % 3;
  const { x, y, z, way } = along(s, (2 * (k + 0.5)) / SPEARS - 1, row * 3.5 - 1 + d(2) * 2.2);
  const up = easedTo(age, 0, 0.09) * (1 + 0.12 * flash(age - 0.09, 0.16));
  const tall = (row === 1 ? 8.5 : 5) * (0.75 + 0.5 * d(3)) * up;
  const lean = 0.22 + 0.32 * d(4) + row * 0.08;
  const side = (d(5) - 0.5) * 0.5;
  const tip = [Math.sin(way) * lean + Math.cos(way) * side, 1, Math.cos(way) * lean - Math.sin(way) * side];
  const heat = 0.9 + 1.5 * flash(age, 0.3) + 1.6 * span(age, STANDS - 0.16, STANDS);
  l.ice.put(row === 1 ? 'crag' : 'spire', [x, y - 0.5, z], tip, d(6) * 6, tall, row === 1 ? 2.9 : 2.2, heat, 1);
}
/** What is left of the spears flies off, turning, and rains down. */
function splinters(l: Loom, s: S, b: number): void {
  if (b <= 0 || b > 1.7) return;
  for (let k = 0; k < 130; k++) {
    const d = (n: number): number => dice(k + s.seed, 830 + n);
    const { x, y, z, way } = along(s, 2 * d(1) - 1, d(2) * 6 - 1);
    const turn = way + (d(3) - 0.5) * 2.4;
    const fast = 5 + 13 * d(4);
    const h = 0.8 + 5.5 * d(5);
    const [px, pz] = [x + Math.sin(turn) * fast * b * 0.8, z + Math.cos(turn) * fast * b * 0.8];
    const py = Math.max(groundY(px, pz) + 0.1, y + h + (3 + 6 * d(6)) * b - 10 * b * b);
    const spin = b * (4 + 8 * d(7));
    const long = (0.7 + 1.5 * d(8)) * (1 - easedTo(b, 1.1, 1.7));
    l.ice.put('shard', [px, py, pz], [Math.sin(spin) + 0.01, Math.cos(spin), d(3) - 0.5], k, long, long * 0.8, 1.2, 1);
  }
}
const upheaval: SignShow = (l, s, a) => {
  if (a > 2.6) return;
  jar(a, 0.36, 0.5);
  jar(a - STANDS, 0.14, 0.25);
  for (let k = 0; k < SPEARS; k++) spear(l, s, k, a);
  splinters(l, s, a - STANDS);
  for (let k = 0; k < 9; k++) {
    const { x, y, z } = along(s, (k - 4) / 4, 1);
    const at = { ...s, x, y, z, seed: s.seed + k * 13 };
    rubble(l, at, 9, 15, 1, a, 0);
    l.storm.glow(x, y + 1.6, z, 6, HUES.arcane, 0.95 * flash(a, 0.32));
    starburst(l, [x, y + 0.6, z], 16, 22, 0.75, HUES.arcane, a, at.seed, 1.2, 12);
    starburst(l, [x, y + 4, z], 9, 12, 0.7, HUES.arcane, a - STANDS, at.seed + 5, 0.9, 9);
    dustWave(l, x, z, 8, 7, a, at.seed, 1.8);
  }
};
export const UPHEAVAL_SIGNS: Readonly<Record<string, SignShow>> = { swelling, upheaval };
