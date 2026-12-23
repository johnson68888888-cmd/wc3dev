// The field he turns upside down: the ground itself comes out by the roots and hangs in lumps over the pit it left, all
// of it turning, tighter and faster, until he drives it back in.
import { INVERT } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { round } from './ascended-show.ts';
import { way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import { fieldTurn, hung } from './lifted.ts';
import { crustPlate } from './slab.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, GREY, type Place3, type Show, STARLIGHT } from './tones.ts';
import { PALE, voltArc } from './volt.ts';
import type { Note } from './war.ts';

const LASTS = INVERT.down - INVERT.lift;
const DEEP = 10;
/**
 * Lumps of ground: rings of them, from the middle out: how many, how far out (share), how big (m), how high (share).
 */
const ISLES = [
  [3, 0.24, 3.6, 0.35],
  [6, 0.66, 3, 0.75],
  [9, 1.08, 2.5, 1.45],
] as const;
/** Every lump at `a`: draws it, returns where they are. */
function isles(s: Tempest, n: Note, a: number): Place3[] {
  const out: Place3[] = [];
  const spin = fieldTurn(a);
  for (const [k, [many, share, big, high]] of ISLES.entries())
    for (let i = 0; i < many; i++) {
      const j = n.seed + k * 29 + i;
      const turn = ((i + 0.4 * dice(j, 1)) / many) * 6.283 - spin * (1.25 - 0.2 * k);
      const far = n.size * share * (1 - 0.14 * way(a, 0.6, LASTS)) + 0.5 * dice(j, 2);
      const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
      const size = big * (0.6 + 0.8 * dice(j, 3));
      const y = n.y - size * 0.3 + hung(j, a) * high;
      // it rocks as it hangs, the outer ones far over
      const lean = 1.3 * dice(j, 5);
      const rock = 0.34 * way(a, 0.1, 0.9) * (1 - way(a, LASTS, LASTS + 0.08));
      const [p, q] = [
        rock * (Math.sin(a * 1.3 + j) + k * lean * Math.sin(j)),
        rock * (Math.cos(a * 1.1 + j * 2) + k * lean * Math.cos(j)),
      ];
      const own = turn + dice(j, 4) * 6;
      const up = unit([p, 1, q]);
      const top = unit(cross(cross(up, [Math.cos(own), 0, Math.sin(own)]), up));
      s.relics.block.pose([x, y, z], up, top, size, 0.5 + 0.9 * way(a, 0.8, LASTS));
      out.push([x, y, z]);
    }
  return out;
}
const cross = (a: Place3, b: Place3): Place3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v: Place3): Place3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** Earth running off the lumps back into the pit, and grit drawn up in a coil round them. */
function loose(s: Tempest, n: Note, a: number, at: readonly Place3[]): void {
  const on = way(a, 0.05, 0.5);
  for (const [i, [x, y, z]] of at.entries())
    for (let k = 0; k < 2; k++) {
      const v = (a * 1.1 + dice(i, k + 5)) % 1;
      s.dust(
        x + 2 * (dice(i, k + 7) - 0.5),
        y - 1.2 - v * 3.4,
        z + 2 * (dice(i, k + 9) - 0.5),
        1.1 + 1.3 * v,
        i * 3 + k,
        0.35 + 0.6 * v,
      );
    }
  for (let i = 0; i < 90; i++) {
    const j = n.seed + i;
    const v = (a * (0.28 + 0.3 * way(a, 0, LASTS)) + dice(j, 12)) % 1;
    const turn = i * 2.4 - fieldTurn(a) * 2.2 - v * 3.4;
    const far = n.size * (1.12 - 0.5 * v) * (0.8 + 0.3 * dice(j, 13));
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    const y = n.y + 0.4 + v * 12;
    const big = (0.2 + 0.55 * dice(j, 14) ** 2) * on * Math.sin(Math.PI * Math.min(1, v * 1.4 + 0.1));
    if (i % 3) s.fire.rock.push(x, y, z, big, big * 0.8, big, j + a * 2, a * dice(j, 8) * 3, a, 0.1);
    else s.glow(x, y, z, 0.5, STARLIGHT, 1.5 * on * Math.sin(Math.PI * v));
  }
}
export const weightless: Show = (s, n, a) => {
  if (a > LASTS + 0.1) return;
  s.cosmos.pit(
    n.x,
    n.z,
    n.size * 1.06 * (0.55 + 0.45 * out3(a * 2.6)),
    DEEP * way(a, 0, 0.45),
    1.6 * fade(a, 0.9) + 0.35,
    0.4 + 1.1 * way(a, 0.3, LASTS),
  );
  const at = isles(s, n, a);
  loose(s, n, a, at);
  // it comes out with a jerk
  for (let i = 0; i < 24 && a < 1.2; i++) {
    const [x, z] = round(n, i, 24, n.size * (0.95 + 0.4 * out3(a * 2)));
    s.dust(x, groundY(x, z) + 0.8 + a * 1.4, z, 2.4 + a * 2.6, n.seed + i, 0.1 + a * 0.75);
  }
  const taut = way(a, 0.7, LASTS);
  for (let i = 0; i < 7; i++) {
    const [p, q] = [at[(i * 5) % at.length], at[(i * 5 + 3) % at.length]];
    voltArc(
      p,
      q,
      s.time,
      60 + i * 11,
      0.8,
      taut * (0.4 + 0.6 * dice(i, Math.floor(s.time * 9))),
      i % 2 ? PALE : undefined,
    );
  }
  s.glow(n.x, n.y + 1.5, n.z, n.size * 0.6, BLUE, 0.22 * taut);
};
/** What is left in the pit: lumps on their sides, sinking. */
function rubble(s: Tempest, n: Note, a: number): void {
  for (let i = 0; i < 14; i++) {
    const j = n.seed + i * 5;
    const [x, z, turn] = round(n, i, 14, n.size * (0.12 + 0.75 * Math.sqrt(dice(j, 1))));
    const tip = 0.25 + 0.75 * dice(j, 2);
    const up = unit([Math.cos(turn * 3) * tip, 1, Math.sin(turn * 3) * tip]);
    const top = unit(cross(cross(up, [Math.cos(turn), 0.2, Math.sin(turn)]), up));
    const size = 2.8 + 2.6 * dice(j, 3);
    const hop = 1.5 * dice(j, 4) * Math.sin(Math.PI * way(a, 0, 0.36));
    const y = groundY(x, z) - size * 0.2 + hop - size * 0.75 * way(a, 1.3, 2.7) ** 2;
    s.relics.block.pose([x, y, z], up, top, size, 1.3 * Math.exp(-a * 1.6));
  }
}
export const slamDown: Show = (s, n, a) => {
  const { x, z } = n;
  s.cosmos.pit(x, z, n.size * 1.06, DEEP * (1 - way(a, 0, 0.14)), 1.8 * fade(a, 0.14), 1.4);
  if (a < 0.1) s.fire.field.ring(x, z, 0, n.size * 1.05, 1, 0, 1, 1);
  s.glow(x, n.y + 1.5, z, n.size * 0.9, STARLIGHT, 1.1 * fade(a, 0.12));
  rubble(s, n, a);
  const flat = { x, z, yaw: 0, run: 0, seed: n.seed };
  // what lay in the pit has nowhere to go but out round the edge
  const r = n.size * (0.75 + 0.35 * out3(a * 4));
  s.surge.curtain({ ...flat, rx: r, rz: r, high: 8, out: 4.4, age: a, rise: 0.12, hang: 0.16, fall: 0.5 });
  s.surge.curtain({
    ...flat,
    rx: r * 0.5,
    rz: r * 0.5,
    high: 5.5,
    out: 1.6,
    age: a - 0.03,
    rise: 0.12,
    hang: 0.12,
    fall: 0.42,
    seed: n.seed + 5,
  });
  outside(s, n, a);
  s.fire.stand(x, z, 0);
  throwRock(s.fire, 0, 0, a, 46, 0.8, 15, n.seed, 0);
  throwSparks(s.fire, 0, 0, a, 30, 15, n.seed);
};
/** The ground beyond the rim goes up in two rings, and the dust rolls out over it. */
function outside(s: Tempest, n: Note, a: number): void {
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 20 + k * 4; i++) {
      const j = n.seed + 200 + k * 40 + i;
      const [x, z, turn] = round({ ...n, seed: j }, i, 20 + k * 4, n.size * (1.12 + 0.27 * k));
      crustPlate(
        s,
        x,
        z,
        turn + 0.8 * (dice(j, 1) - 0.5),
        a - 0.05 - 0.09 * k,
        (3.9 - 1.3 * k) * (0.6 + 0.7 * dice(j, 2)),
        j,
        0.3 + 0.25 * dice(j, 3),
      );
    }
  for (let i = 0; i < 34; i++) {
    const [x, z] = round(n, i, 34, n.size * (0.8 + 1.05 * out3(a * 1.8)));
    s.dust(x, groundY(x, z) + 0.8 + 2.4 * a, z, 3 + 4.4 * a, n.seed + i, 0.03 + a * 0.6);
  }
  s.ring(n.x, n.y, n.z, n.size * (0.6 + 0.8 * out3(a * 6)), GREY, n.seed, a / 0.3);
}
