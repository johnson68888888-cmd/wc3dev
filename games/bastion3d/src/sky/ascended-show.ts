// Where the second form himself strikes: the kick off the ground, the crater he makes, and the dust of stars after it.
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import { crustPlate } from './slab.ts';
import type { Tempest } from './storm.ts';
import { fade, GREY, type Show, SOLAR, STARLIGHT } from './tones.ts';
import type { Note } from './war.ts';

/** The kick that takes him out of the picture. */
export const kickOff: Show = (s, n, a) => {
  s.ring(n.x, n.y, n.z, 2 + n.size * 1.3 * out3(a * 7), STARLIGHT, n.seed, a / 0.4);
  if (a < 0.5)
    s.beam([n.x, n.y, n.z], [n.x, n.y + 60 * way(a, 0, 0.12), n.z], 3 * fade(a, 0.5), STARLIGHT, n.seed, a / 0.5);
  for (let i = 0; i < 7; i++) crustPlate(s, ...round(n, i, 7, 2.6), a, 1.9, n.seed + i, 0.1);
  for (let i = 0; i < 14; i++) {
    const [x, z] = round(n, i, 14, 1.5 + 5 * out3(a * 4));
    s.dust(x, n.y + 0.6 + a * 1.2, z, 1.6 + a * 2.4, n.seed + i, 0.1 + a * 0.75);
  }
};
/** Place `i` of `many` round the middle, `r` metres out. */
export const round = (n: Note, i: number, many: number, r: number): [x: number, z: number, turn: number] => {
  const turn = ((i + 0.6 * dice(n.seed + i, 31)) / many) * 6.283;
  return [n.x + Math.cos(turn) * r, n.z + Math.sin(turn) * r, turn];
};
/** Rings of crust thrown up one after another, each higher than a man; those behind topple first. */
export function crustWaves(s: Tempest, n: Note, a: number, rings: number, reach: number, gap: number): void {
  for (let k = 0; k < rings; k++) {
    const r = (reach * (k + 0.8)) / rings;
    const many = Math.round(5 + r * 1.35);
    for (let i = 0; i < many; i++) {
      const j = n.seed + i * 3 + k * 41;
      if (dice(j, 6) < 0.25) continue;
      const [x, z, turn] = round(n, i, many, r * (0.84 + 0.32 * dice(j, 2)));
      const b = a - k * gap - 0.03 * dice(j, 3);
      crustPlate(
        s,
        x,
        z,
        turn + 1.1 * (dice(j, 7) - 0.5),
        b,
        (2.5 + 0.35 * k) * (0.45 + 0.95 * dice(j, 4) ** 1.5),
        j,
        0.18 + 0.25 * dice(j, 5),
      );
      if (i % 2 === 0 && b > 0) s.dust(x, n.y + 0.7 + b * 1.3, z, 2 + b * 2.6, j, 0.1 + b * 0.6);
    }
  }
}
/** What he leaves where he fell: the ground in rings, and a bowl of glass that takes its time to cool. */
export const crater: Show = (s, n, a) => {
  s.cosmos.sun(n.x, n.y + 0.6, n.z, 1.5 + n.size * 0.72 * out3(a * 9), s.time, 1.1, way(a, 0.02, 0.42));
  s.glow(n.x, n.y + 1.5, n.z, n.size * 1.2, SOLAR, 1.8 * fade(a, 0.22));
  s.cosmos.glass(n.x, n.z, n.size * 0.82 * out3(a * 12), Math.exp(-a * 0.75), 1 - way(a, 4.6, 6));
  crustWaves(s, n, a, 4, n.size * 1.05, 0.075);
  s.ring(n.x, n.y, n.z, 2 + n.size * 1.4 * out3(a * 6), GREY, n.seed, a / 0.36);
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 30, 0.6, 12, n.seed, 0.7);
  throwSparks(s.fire, 0, 0, a, 40, 15, n.seed);
  embers(s, n, a, n.size, 24);
};
/** Star dust that comes down slowly after the great blows. */
export function embers(s: Tempest, n: Note, a: number, r: number, many: number): void {
  for (let i = 0; i < many; i++) {
    const j = n.seed + i;
    const life = 2.4 + 2.6 * dice(j, 21);
    if (a > life) continue;
    const far = r * 1.1 * Math.sqrt(dice(j, 22)) * out3(a * 4);
    const turn = i * 2.4 + 0.3 * Math.sin(a + i);
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    const y = groundY(x, z) + Math.max(0.1, (4 + 10 * dice(j, 23)) * out3(a * 5) - 0.7 * a * a * (1 + dice(i, 24)));
    const beat = 0.65 + 0.35 * Math.sin(s.time * 11 + i * 3);
    s.glow(x, y, z, 0.4 + 0.3 * dice(i, 25), i % 3 ? SOLAR : STARLIGHT, 1.5 * beat * fade(a, life));
  }
}
