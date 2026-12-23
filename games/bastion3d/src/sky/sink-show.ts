// The second form's fall: he strikes a hole in the world. The floor turns to stars under the crowd, the air folds in
// on the fist, stones hang without weight, and then the stars he called come straight down.
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { way } from './aura-kit.ts';
import { out3, plate } from './blow-show.ts';
import { bitten } from './dragon-show.ts';
import { fade, type Show, STARLIGHT } from './tones.ts';

const HOLDS = 0.95;
export const sink: Show = (s, n, a) => {
  bitten(s, n, a, 15);
  const open = out3(a * 9);
  const shut = way(a, 1.35, 1.9);
  const r = n.size * open * (1 - shut);
  if (r > 0.3) s.cosmos.night(n.x, n.z, r, 0.96, 1.5, 0.6 + a * 1.4, 1.2);
  // the air: pressed flat, let out, gone
  if (a < 0.24)
    s.cosmos.heavy(n.x, n.y + 1.4, n.z, 1 + 10 * out3(a * 12), 0.9 * fade(a, 0.24), s.time, 0.4 * fade(a, 0.2));
  s.glow(n.x, n.y + 1.4, n.z, 7, STARLIGHT, 1.3 * fade(a, 0.1));
  if (a < 0.22) s.beam([n.x, n.y, n.z], [n.x, n.y + 34, n.z], 2 * fade(a, 0.16), STARLIGHT, n.seed, a / 0.22);
  for (let i = 0; i < 40; i++) {
    const j = n.seed + i;
    const turn = i * 2.4;
    const far = n.size * (0.25 + 0.75 * Math.sqrt(dice(j, 1)));
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    const top = 0.8 + 3.6 * dice(j, 2);
    const drop = Math.max(0, a - HOLDS);
    const y = groundY(x, z) + top * out3(a * 7) + 0.25 * a - 0.5 * 26 * drop * drop;
    const big = 0.2 + 0.5 * dice(j, 3) ** 2;
    if (y > groundY(x, z)) s.fire.rock.push(x, y, z, big, big * 0.8, big, turn + a, a * (1 + dice(j, 4)), a, 0);
  }
  for (let i = 0; i < 18; i++) {
    const turn = i * 0.349;
    plate(
      s,
      n.x + Math.cos(turn) * n.size * 0.98,
      n.z + Math.sin(turn) * n.size * 0.98,
      turn,
      a - 0.06,
      1 + 0.8 * dice(n.seed + i, 5),
      n.seed + i,
      0,
    );
  }
};
/** A star that falls straight: a line first, then the shaft, then the splash. */
export const starfall: Show = (s, n, a) => {
  const wait = 0.16;
  const g = n.y;
  if (a < wait) {
    s.beam([n.x, g, n.z], [n.x, g + 30, n.z], 0.25, STARLIGHT, n.seed, 0.6);
    return;
  }
  const b = a - wait;
  if (b < 0.32) s.beam([n.x, g, n.z], [n.x, g + 32, n.z], n.size * 1.1 * fade(b, 0.36), STARLIGHT, n.seed, b / 0.32);
  s.glow(n.x, g + 0.7, n.z, n.size * 1.5, STARLIGHT, 1.7 * fade(b, 0.16));
  for (let i = 0; i < 9; i++) {
    const turn = i * 0.698 + n.seed;
    const r = 5 * b * (0.5 + dice(n.seed + i, 1));
    const y = g + (4 + 4 * dice(n.seed + i, 2)) * b - 9 * b * b;
    if (y > g) s.glow(n.x + Math.cos(turn) * r, y, n.z + Math.sin(turn) * r, 0.42, STARLIGHT, 2 * fade(b, 0.8));
  }
  for (let i = 0; i < 4; i++)
    plate(s, n.x + Math.cos(i * 1.571) * 0.9, n.z + Math.sin(i * 1.571) * 0.9, i * 1.571, b, 0.8, n.seed + i, 0);
};
