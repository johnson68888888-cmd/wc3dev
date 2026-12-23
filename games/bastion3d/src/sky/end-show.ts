// 天穹终焉: the night falls and everything loose stands still; star after star goes out and into the sun he holds, the
// sun becomes a point, there is nothing for a moment, and then all of it comes back at once.
import { END } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { crustWaves, embers } from './ascended-show.ts';
import { way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, GREY, type Show, SOLAR, STARLIGHT } from './tones.ts';
import type { Note } from './war.ts';

const ease = (u: number) => u * u * (3 - 2 * u);
const STONES = 64;
/** They climb until time stops, and hang there until it goes on. */
function stones(s: Tempest, n: Note, t: number): void {
  const climb = ease(way(Math.min(t, END.still), END.night + 0.15, END.still));
  if (climb <= 0) return;
  for (let i = 0; i < STONES; i++) {
    const j = n.seed + i;
    const r = END.r * (0.25 + 0.72 * Math.sqrt(dice(j, 2)));
    const [x, z] = [n.x + Math.cos(i * 2.4) * r, n.z + Math.sin(i * 2.4) * r];
    const big = 0.14 + 0.4 * dice(j, 4) ** 2;
    const y = groundY(x, z) + 0.2 + climb * (1 + 6.5 * dice(j, 3));
    s.fire.rock.push(x, y, z, big, big * 0.8, big * 1.1, climb * 5 + i, climb * 3 + i, climb * 2 + i, 0.1);
  }
}
/** The stage itself, from the falling night to the point; its clock is the skill's own. */
export const night: Show = (s, n, a) => {
  const t = a + END.night;
  const burst = t - END.burst;
  if (burst > 0.5) return;
  const spread = out3(a * 4.2);
  // its stars go out one by one, into his hands
  const drunk = ease(way(t, END.still, END.shut));
  const dark = burst < 0 ? 0.96 : 0.96 * fade(burst, 0.5);
  s.cosmos.night(
    n.x,
    n.z,
    END.r * spread,
    dark,
    1.25 * (1 - 0.92 * drunk),
    0.4 + drunk * 2.2,
    0.2 - 0.12 * way(t, END.shut, END.shut + 0.1),
  );
  if (a < 0.5) s.ring(n.x, n.y, n.z, END.r * spread * 1.05, BLUE, n.seed, a / 0.5);
  if (burst >= 0) return;
  const stop = t - END.still;
  if (stop > 0 && stop < 0.5) s.ring(n.x, n.y, n.z, END.r * out3(stop * 9), STARLIGHT, n.seed + 1, stop / 0.5);
  stones(s, n, t);
};
/** All of it comes back: a wall of light, the ground in waves before it, and glass where the night lay. */
export const supernova: Show = (s, n, a) => {
  const { x, y, z } = n;
  s.cosmos.sun(x, y + 2, z, 1 + n.size * 1.12 * out3(a * 6.5), s.time, 1.25, way(a, 0.06, 0.75));
  s.glow(x, y + 5, z, n.size * 1.9, SOLAR, 2 * fade(a, 0.3));
  s.cosmos.glass(x, z, END.r * 1.04, Math.exp(-a * 0.5), way(a, 0, 0.08) * (1 - way(a, 4.8, 6)));
  crustWaves(s, n, a, 3, n.size * 1.05, 0.11);
  s.ring(x, y, z, 2 + n.size * 1.45 * out3(a * 4.5), GREY, n.seed, a / 0.6);
  for (let i = 0; i < 30; i++) {
    const turn = i * 0.2094;
    const far = n.size * (0.25 + 1.05 * out3(a * 3.4));
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
    s.dust(x + dx * far, y + 1 + a * 1.6, z + dz * far, 3 + a * 3.4, n.seed + i, 0.06 + a * 0.45);
  }
  s.fire.stand(x, z, 0);
  throwRock(s.fire, 0, 0, a, 40, 0.65, 16, n.seed, 0.9);
  throwSparks(s.fire, 0, 0, a, 50, 18, n.seed);
  embers(s, n, a, n.size, 54);
};
