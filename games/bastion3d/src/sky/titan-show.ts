// The mountain titan's blows: stone and furnace heat, no current. The ground stands up in teeth, the hill he tears out
// breaks over the crowd, and what shines is the melt in the cracks.
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { out3, plate } from './blow-show.ts';
import type { Tempest } from './storm.ts';
import { fade, GREY, MOLTEN, type Show } from './tones.ts';
import type { Note } from './war.ts';

const PULL = 17;
/** A tooth of rock driven out of the ground at (x, z), leaning along `turn`; it stands, then sinks. */
function tooth(s: Tempest, x: number, z: number, turn: number, a: number, high: number, seed: number): void {
  if (a <= 0 || a > 2.6) return;
  const up = 1 - Math.exp(-a * 24) * Math.cos(a * 38);
  const sink = Math.max(0, a - 1.5) ** 2 * 2.6;
  const lean = 0.35 + 0.35 * dice(seed, 1);
  const way = [Math.cos(turn) * lean, 1, Math.sin(turn) * lean];
  const y = groundY(x, z) + high * (0.82 * up - 0.5) - sink;
  s.relics.fang.put([x, y, z], way, seed * 1.7, high, high * (0.72 + 0.22 * dice(seed, 2)), 1.7 * Math.exp(-a * 1.3));
}
/** Cracks that run out from the middle and hold melt. */
function cracks(s: Tempest, n: Note, a: number, many: number, r: number): void {
  if (a > 0.32) return;
  const reach = r * Math.min(1, a / 0.26);
  for (let i = 0; i < many; i++) {
    const turn = (i / many) * 6.283 + dice(n.seed, 6) + 0.25 * Math.sin(reach * 1.4 + i * 2);
    s.fire.field.ring(n.x + Math.cos(turn) * reach, n.z + Math.sin(turn) * reach, 0, 0.62, 0, 1, 1, 1);
  }
}
/** Earth thrown out low and wide: heavy, brown, slow to settle. */
function pall(s: Tempest, n: Note, a: number, r: number, many: number): void {
  for (let i = 0; i < many; i++) {
    const j = n.seed + i;
    const turn = (i / many) * 6.283 + dice(j, 3) * 0.4;
    const far = r * (0.35 + 0.75 * out3(a * 3.4)) * (0.75 + 0.35 * dice(j, 4));
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    s.dust(
      x,
      groundY(x, z) + 0.7 + a * (0.7 + dice(j, 5)),
      z,
      2 + a * 2.6,
      j,
      0.06 + a * 0.5,
      i % 4 ? undefined : GREY,
    );
  }
}
/** Lumps of the hill itself, thrown and left lying until they sink. */
function lumps(s: Tempest, n: Note, a: number, many: number, big: number, out: number): void {
  if (a > 2.6) return;
  for (let i = 0; i < many; i++) {
    const j = n.seed + i * 13;
    const turn = i * 2.4 + n.seed;
    const lift = 4 + 6 * dice(j, 1);
    const air = (2 * lift) / PULL;
    const t = Math.min(a, air);
    const far = out * (0.35 + 0.65 * dice(j, 2)) * (t + 0.12 * out3((a - t) * 5));
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    const size = big * (0.35 + 0.65 * dice(j, 3) ** 2);
    const y = groundY(x, z) + size * 0.3 + lift * t - 0.5 * PULL * t * t - Math.max(0, a - 1.7) * 1.3;
    const roll = t * (4 + 4 * dice(j, 4)) + i;
    s.relics.hill.put(
      [x, y, z],
      [Math.sin(roll), Math.cos(roll), Math.sin(i)],
      roll,
      size,
      size,
      1.6 * Math.exp(-a * 1.5),
    );
  }
}
/** An ordinary fist: a short crown of teeth and the melt under it. */
export const crush: Show = (s, n, a) => {
  cracks(s, n, a, 7, n.size * 1.15);
  s.glow(n.x, n.y + 0.5, n.z, 3.2, MOLTEN, 1.5 * fade(a, 0.2));
  for (let i = 0; i < 7; i++) {
    const turn = i * 0.898 + dice(n.seed, 8);
    const r = n.size * (0.62 + 0.3 * dice(n.seed + i, 9));
    tooth(
      s,
      n.x + Math.cos(turn) * r,
      n.z + Math.sin(turn) * r,
      turn,
      a - 0.02 * i,
      1.1 + 0.8 * dice(n.seed + i, 7),
      n.seed + i,
    );
  }
  pall(s, n, a, n.size * 1.4, 11);
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 14, 0.5, 6, n.seed, 0.7);
  throwSparks(s.fire, 0, 0, a, 14, 7, n.seed);
};
/** Both fists go in to the wrist: the ground round them comes loose. */
export const dig: Show = (s, n, a) => {
  cracks(s, n, a, 6, 3.4);
  for (let i = 0; i < 12; i++) {
    const turn = i * 0.524;
    const r = 1.9 + 0.8 * dice(n.seed + i, 1);
    plate(
      s,
      n.x + Math.cos(turn) * r,
      n.z + Math.sin(turn) * r,
      turn,
      a - 0.012 * i,
      0.9 + 0.7 * dice(n.seed + i, 2),
      n.seed + i,
      0.5,
    );
  }
  pall(s, n, a, 3.4, 10);
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 12, 0.45, 5, n.seed, 0.5);
};
/** The hill comes down and breaks; three circles of teeth stand up round it, each higher than the one before. */
export const shatter: Show = (s, n, a) => {
  cracks(s, n, a, 11, n.size * 0.95);
  s.glow(n.x, n.y + 1.2, n.z, 9, MOLTEN, 1.9 * fade(a, 0.24));
  if (a < 0.4)
    for (let i = 0; i < 12; i++) {
      const turn = i * 0.524 + n.seed;
      const long = 4.5 * (0.6 + 0.6 * dice(n.seed + i, 2));
      s.jet(
        n.x,
        n.y + 0.4,
        n.z,
        Math.cos(turn) * 0.85,
        0.5,
        Math.sin(turn) * 0.85,
        long,
        2,
        MOLTEN,
        n.seed + i,
        a / 0.4,
      );
    }
  for (let k = 0; k < 3; k++) {
    const b = a - 0.04 - k * 0.2;
    if (b <= 0) continue;
    const many = 8 + k * 5;
    const r = 3.4 + k * 3.1;
    for (let i = 0; i < many; i++) {
      const j = n.seed + i * 5 + k * 97;
      const turn = ((i + 0.6 * dice(j, 1)) / many) * 6.283;
      const far = r * (0.92 + 0.18 * dice(j, 2));
      const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
      // none under himself
      if (Math.hypot(x - n.path[0], z - n.path[1]) < 3.6) continue;
      tooth(s, x, z, turn, b - 0.06 * dice(j, 3), (2.1 + 0.8 * k) * (0.75 + 0.5 * dice(j, 4)), j);
    }
    pall(s, { ...n, seed: n.seed + k * 40 }, b, r * 1.15, 10 + k * 5);
  }
  lumps(s, n, a, 13, 1.7, 9);
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 34, 0.6, 11, n.seed, 0.9);
  throwSparks(s.fire, 0, 0, a, 34, 12, n.seed);
};
