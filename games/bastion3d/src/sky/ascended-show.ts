// Where the second form strikes: rents his claws leave in the air, the crater he makes himself, the ground his sword
// opens, and the field he turns upside down.
import { INVERT, VERDICT } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { way } from './aura-kit.ts';
import { out3, plate } from './blow-show.ts';
import { hung } from './lifted.ts';
import { crustPlate } from './slab.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, GREY, type Place3, type Show, SOLAR, STARLIGHT } from './tones.ts';
import type { Note } from './war.ts';

/** Three rents side by side, bent round him; they hang there, and shut with a crack. Path: which hand. */
export const gash: Show = (s, n, a) => {
  const [side] = n.path;
  const shuts = 0.42;
  const b = a - shuts;
  for (let k = 0; k < 3; k++) {
    const r = n.size - 1.5 * k;
    const run = way(a, k * 0.02, 0.1 + k * 0.02);
    const at = (v: number): Place3 => {
      const turn = n.yaw - side * v * 1.05;
      return [n.x + Math.sin(turn) * r, n.y + 4.4 + 1.5 * k + side * v * 5, n.z + Math.cos(turn) * r];
    };
    const gone = b < 0 ? 0.25 * (1 - run) : way(b, 0, 0.09);
    s.rent(at(-0.72), at(-0.72 + 1.44 * run), 2.3 - 0.3 * k, STARLIGHT, n.seed + k * 5, gone);
    if (b < 0 || b > 0.4) continue;
    for (let i = 0; i < 5; i++) {
      const p = at(-0.9 + i * 0.45);
      s.glow(...p, 2.4, STARLIGHT, 1.3 * fade(b, 0.14));
      const [ox, oz] = [(p[0] - n.x) / r, (p[2] - n.z) / r];
      s.jet(...p, ox, 0.1, oz, 3.4, 0.7, STARLIGHT, n.seed + i + k * 9, b / 0.3);
    }
  }
  if (b > 0 && b < 0.05) s.fire.stand(n.x, n.z, n.yaw);
};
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
const round = (n: Note, i: number, many: number, r: number): [x: number, z: number, turn: number] => {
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
/** The sides of one cut, shoved apart and up; they drop back as it shuts. */
function lips(s: Tempest, n: Note, a: number, yaw: number, key: number): void {
  const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
  const N = 13;
  for (let i = 0; i < N * 2; i++) {
    const side = i % 2 ? 1 : -1;
    const u = ((i >> 1) + 0.5) / N;
    const j = n.seed + i + key;
    const taper = Math.max(0, 1 - Math.abs(u * 2 - 1) ** 3);
    const off = (u - 0.5) * n.size;
    const wide = 1.1 + 2.1 * taper + 0.6 * dice(j, 1);
    const [x, z] = [n.x + dx * off + dz * side * wide, n.z + dz * off - dx * side * wide];
    const size = (1.7 + 2.1 * taper) * (0.5 + 0.8 * dice(j, 2));
    const b = a - u * 0.09;
    crustPlate(
      s,
      x,
      z,
      Math.atan2(-dx * side, dz * side) + 0.9 * (dice(j, 5) - 0.5),
      b,
      size,
      j,
      VERDICT.shuts - 0.25 + 0.2 * dice(j, 3),
    );
    if (i % 3 === 0 && b > 0) s.dust(x, n.y + 0.8 + b, z, 2 + b * 2.2, j, 0.1 + b * 0.5);
    const c = a - VERDICT.shuts;
    if (c > 0 && i % 2) {
      s.dust(n.x + dx * off, n.y + 1 + c * 3, n.z + dz * off, 2.4 + c * 3, j + 7, 0.05 + c * 0.7);
      if (c < 0.3 && dice(j, 4) > 0.45)
        s.jet(
          n.x + dx * off,
          n.y,
          n.z + dz * off,
          dice(j, 8) - 0.5,
          1,
          dice(j, 9) - 0.5,
          9 * dice(j, 4),
          2,
          BLUE,
          j,
          c / 0.3,
        );
    }
  }
}
/** The ground in two halves with the night between them. Path: 1 when a second cut crosses it. */
export const cleft: Show = (s, n, a) => {
  const [crossed] = n.path;
  const shut = way(a, VERDICT.shuts - 0.16, VERDICT.shuts) ** 2;
  const half = 2.3 * out3(a * 9) * (1 - shut);
  s.cosmos.chasm(n.x, n.z, n.yaw, n.size, half, 0.5 + 1.4 * fade(a, 0.5) + 1.5 * shut, crossed > 0 && a > 0.2);
  lips(s, n, a, n.yaw, 0);
  if (crossed && a > 0.2) lips(s, n, a - 0.2, n.yaw + Math.PI / 2, 97);
  const [dx, dz] = [Math.sin(n.yaw) * n.size * 0.5, Math.cos(n.yaw) * n.size * 0.5];
  if (a < 0.3)
    s.beam(
      [n.x - dx, n.y + 0.8, n.z - dz],
      [n.x + dx, n.y + 0.8, n.z + dz],
      3.4 * fade(a, 0.3),
      STARLIGHT,
      n.seed,
      a / 0.3,
    );
  // light and grit that rise out of it while it stands open
  for (let i = 0; i < 26 && a < VERDICT.shuts; i++) {
    const v = (a * (0.5 + 0.5 * dice(i, 1)) + dice(n.seed + i, 2)) % 1;
    const u = dice(n.seed + i, 3) * 1.8 - 0.9;
    s.glow(n.x + dx * u, n.y + 5 * v, n.z + dz * u, 0.5, STARLIGHT, 1.3 * (1 - v) * way(a, 0.1, 0.4));
  }
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 22, 0.6, 12, n.seed, 0);
};
/** Everything loose goes up, slowly, and hangs with them. */
export const weightless: Show = (s, n, a) => {
  const last = INVERT.down - INVERT.lift;
  if (a > last + 0.1) return;
  const on = way(a, 0, 0.5);
  for (let i = 0; i < 70; i++) {
    const j = n.seed + i;
    const [x, z] = round({ ...n, seed: j }, i, 70, n.size * Math.sqrt(dice(j, 6)));
    const big = 0.2 + 0.5 * dice(j, 7) ** 2;
    const y = hung(j, a) * 1.15;
    if (y > 0.05) s.fire.rock.push(x, groundY(x, z) + y, z, big, big * 0.8, big, j + a, a * dice(j, 8), a * 0.6, 0.1);
  }
  for (let i = 0; i < 9; i++) {
    // whole plates of the ground come away too
    const j = n.seed + i * 7;
    const [x, z, turn] = round(n, i, 9, n.size * (0.45 + 0.45 * dice(j, 9)));
    const spin = 0.35 * a * (dice(j, 11) - 0.3);
    const top = [Math.cos(turn) * Math.cos(spin), Math.sin(spin), Math.sin(turn) * Math.cos(spin)];
    const face = [-Math.cos(turn) * Math.sin(spin), Math.cos(spin), -Math.sin(turn) * Math.sin(spin)];
    const y = groundY(x, z) + hung(j, a) * 0.8 - 0.6 * (1 - way(a, 0, 0.3));
    if (a > 0.05) s.relics.slab.pose([x, y, z], face, top, 2.2 + 1.3 * dice(j, 10), 0.5);
  }
  for (let i = 0; i < 60; i++) {
    const v = (a * 0.7 + dice(n.seed + i, 12)) % 1;
    const [x, z] = round(n, i, 60, n.size * (0.2 + 0.78 * dice(n.seed + i, 13)));
    const y = groundY(x, z) + v * 8;
    s.glow(x, y, z, 0.42, STARLIGHT, 1.5 * on * Math.sin(Math.PI * v));
  }
};
/** All of it at once, straight down. */
export const slamDown: Show = (s, n, a) => {
  s.glow(n.x, n.y + 1, n.z, n.size * 1.3, STARLIGHT, 0.9 * fade(a, 0.14));
  for (let i = 0; i < 26; i++) {
    // and the wall of dirt it squeezes out sideways
    const [x, z] = round(n, i, 26, n.size * (0.6 + 0.75 * out3(a * 4)));
    s.dust(x, n.y + 0.8 + 2.2 * a, z, 2.8 + 3.6 * a, n.seed + i, 0.02 + a * 0.42);
  }
  for (let i = 0; i < 15; i++) {
    const j = n.seed + i;
    const [x, z] = round({ ...n, seed: j }, i, 15, n.size * (0.15 + 0.8 * Math.sqrt(dice(j, 14))));
    if (a < 0.08) s.fire.field.ring(x, z, 0, 1.5, 0, 0, 1, 1);
    for (let k = 0; k < 4; k++)
      plate(s, x + Math.cos(k * 1.6 + i) * 1.1, z + Math.sin(k * 1.6 + i) * 1.1, k * 1.6 + i, a, 0.9, j + k * 5, 0);
    for (let k = 0; k < 2; k++) {
      const far = (1 + k) * (0.6 + 2.6 * out3(a * 5));
      s.dust(
        x + Math.cos(i + k * 3) * far,
        n.y + 0.5 + a,
        z + Math.sin(i + k * 3) * far,
        1.8 + a * 3,
        j + k,
        0.06 + a * 0.6,
      );
    }
  }
  for (let i = 0; i < 16; i++) {
    const [x, z, turn] = round(n, i, 16, n.size * 0.98);
    if (dice(n.seed + i, 18) > 0.3)
      crustPlate(
        s,
        x,
        z,
        turn + dice(i, 19) - 0.5,
        a - 0.05,
        1.4 + 2 * dice(i, 20),
        n.seed + i,
        0.15 + 0.2 * dice(i, 15),
      );
  }
  s.ring(n.x, n.y, n.z, n.size * (0.5 + 0.8 * out3(a * 7)), GREY, n.seed, a / 0.35);
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 24, 0.5, 11, n.seed, 0);
};
