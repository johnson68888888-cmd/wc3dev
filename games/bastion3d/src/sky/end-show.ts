// 天穹终焉: the night falls and everything loose stands still; star after star goes out and into the sun in his hand;
// he bears it down under one palm, rolls it over them, and drives it into the ground.
import { END } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { gobs, throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { crustWaves, embers } from './ascended-show.ts';
import { way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import { crustPlate } from './slab.ts';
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
  if (burst > 0) return;
  const spread = out3(a * 4.2);
  // its stars go out one by one, into his hands
  const drunk = ease(way(t, 1.8, 4.3));
  // the sun puts it out where it lands
  const dark = 0.96 * (1 - way(t, END.land, END.land + 0.35));
  s.cosmos.night(
    n.x,
    n.z,
    END.r * spread,
    dark,
    1.25 * (1 - 0.92 * drunk),
    0.4 + drunk * 2.2,
    0.08 - 0.05 * way(t, END.cast, END.land),
  );
  if (a < 0.5) s.ring(n.x, n.y, n.z, END.r * spread * 1.05, BLUE, n.seed, a / 0.5);
  const stop = t - END.still;
  if (stop > 0 && stop < 0.5) s.ring(n.x, n.y, n.z, END.r * out3(stop * 9), STARLIGHT, n.seed + 1, stop / 0.5);
  stones(s, n, t);
};
/** The sun is in the ground: the crust round it stands up and is pushed outwards, light under every edge. */
export const sunk: Show = (s, n, a) => {
  const u = way(a, 0, 0.4);
  for (let i = 0; i < 26; i++) {
    const j = n.seed + i;
    const turn = i * 0.2417 + 0.2 * dice(j, 1);
    const r = n.size * (0.9 + 0.25 * dice(j, 2) + 0.5 * u);
    const [x, z] = [n.x + Math.cos(turn) * r, n.z + Math.sin(turn) * r];
    crustPlate(s, x, z, turn, a, 1.8 + 2.4 * dice(j, 3), j, 0.45);
    s.dust(x, n.y + 1 + a * 3, z, 2.6 + 4 * a, j, 0.05 + a * 0.6);
    if (i % 2 && u < 1) s.jet(x, n.y, z, Math.cos(turn) * 0.5, 1, Math.sin(turn) * 0.5, 3 + 7 * u, 1.6, SOLAR, j, 0.2);
  }
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 20, 0.6, 13, n.seed, 0.8);
};
/** The ground itself goes up: slabs of it end over end, and melt in walls that tear and rain back. */
function splash(s: Tempest, n: Note, a: number): void {
  for (let i = 0; i < 30; i++) {
    const j = n.seed + i;
    const turn = i * 2.4 + dice(j, 51);
    const up = 18 + 19 * dice(j, 52);
    const far = 3 + (5 + 11 * dice(j, 53)) * a;
    const [c, d] = [Math.cos(turn), Math.sin(turn)];
    const [x, z] = [n.x + c * far, n.z + d * far];
    const y = groundY(x, z) + up * a - 23 * a * a;
    if (y < groundY(x, z) - 1) continue;
    const tip = a * (3 + 5 * dice(j, 54)) + i;
    const top = [c * Math.cos(tip), Math.sin(tip), d * Math.cos(tip)];
    const face = [-c * Math.sin(tip), Math.cos(tip), -d * Math.sin(tip)];
    s.relics.slab.pose([x, y, z], face, top, 1.4 + 2.8 * dice(j, 55) ** 2, 1.4 * fade(a, 1));
    if (i % 2 && a < 1) s.dust(x, y, z, 1.6 + 2 * a, j, 0.25 + 0.6 * a);
  }
  // the melt stands up in walls, tears along its lip and comes down
  const flat = { x: n.x, z: n.z, yaw: 0, run: 0 };
  const r = 4 + 9 * out3(a * 4);
  s.melt.curtain({ ...flat, rx: r, rz: r, high: 9.5, out: 4.6, age: a, rise: 0.17, hang: 0.3, fall: 0.6, seed: 3 });
  s.melt.curtain({
    ...flat,
    rx: r * 0.55,
    rz: r * 0.55,
    high: 13,
    out: 3,
    age: a - 0.04,
    rise: 0.2,
    hang: 0.34,
    fall: 0.62,
    seed: 8,
  });
  s.melt.curtain({
    ...flat,
    rx: 1.6,
    rz: 1.6,
    high: 17,
    out: 2.4,
    age: a - 0.02,
    rise: 0.22,
    hang: 0.3,
    fall: 0.6,
    seed: 5,
  });
  s.fire.stand(n.x, n.z, 0);
  const on = { at: (x: number, z: number) => s.fire.at(x, z), melt: s.melt };
  gobs(on, 0, 0, a, 60, 13, n.seed);
  for (let i = 0; i < 6; i++) gobs(on, Math.cos(i * 1.047) * 9, Math.sin(i * 1.047) * 9, a, 14, 7, n.seed + i);
}
/** Four wings alight: the ground passes the blow on, a second wall of melt rolling out from the rim. */
export const secondWall: Show = (s, n, a) => {
  const flat = { x: n.x, z: n.z, yaw: 0, run: 0, rise: 0.12, hang: 0.16, fall: 0.5 };
  const r = n.size * (0.55 + 0.45 * out3(a * 2.6));
  s.melt.curtain({ ...flat, rx: r, rz: r, high: 5, out: 4.2, age: a, seed: 11 });
  s.melt.curtain({ ...flat, rx: r * 0.86, rz: r * 0.86, high: 3.2, out: 2.6, age: a - 0.07, seed: 14 });
  crustWaves(s, n, a, 1, n.size, 0.08);
  for (let i = 0; i < 20; i++) {
    const turn = i * 0.3142;
    const [x, z] = [n.x + Math.cos(turn) * r, n.z + Math.sin(turn) * r];
    s.dust(x, groundY(x, z) + 1 + a, z, 2.6 + a * 3, n.seed + i, 0.08 + a * 0.5);
  }
};
/** All of it comes back: a wall of light, the ground in waves before it, and glass where the night lay. */
export const supernova: Show = (s, n, a) => {
  const { x, y, z } = n;
  s.cosmos.sun(x, y + 2, z, 6.4 + (n.size * 0.66 - 6.4) * out3(a * 9), s.time, 1.3, way(a, 0.02, 0.3));
  s.glow(x, y + 5, z, n.size * 1.9, SOLAR, 2 * fade(a, 0.3));
  s.cosmos.glass(x, z, END.r * 1.04, Math.exp(-a * 0.5), way(a, 0, 0.08) * (1 - way(a, 4.8, 6)));
  splash(s, n, a);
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
