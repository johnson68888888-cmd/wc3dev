// The star drake's fire: violet, and where it touches the ground crystal grows. His fall drives a crown of it out of
// the earth, which stands a moment and bursts.
import { CROWN } from '../data/sky-units.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { groundY } from '../world/heights.ts';
import { on, way } from './aura-kit.ts';
import { out3, plate } from './blow-show.ts';
import type { Fighter } from './fighter.ts';
import type { Body } from './fighter-view.ts';
import type { Tempest } from './storm.ts';
import { fade, type Place3, type Show, STARLIGHT, VIOLET } from './tones.ts';
import type { Note } from './war.ts';

const ROSE: Tint = [1.9, 0.3, 1.25];
const DEEP: Tint = [0.4, 0.08, 1.25];
const PULL = 15;
const MAW = ['Head', 0.9, -0.55, 0] as const;
const HEART = ['Chest', 0.6, -0.4, 0] as const;

/** A crystal that shoots out of the ground at (x, z) along `turn` and stands until `until`; then only splinters. */
function shoot(
  s: Tempest,
  x: number,
  z: number,
  turn: number,
  a: number,
  long: number,
  seed: number,
  until: number,
): void {
  if (a <= 0) return;
  const g = groundY(x, z);
  const lean = 0.3 + 0.5 * dice(seed, 1);
  const dir: Place3 = [Math.cos(turn) * lean, 1, Math.sin(turn) * lean];
  if (a < until) {
    const up = 1 - Math.exp(-a * 26) * Math.cos(a * 30);
    // it hums before it breaks
    const near = way(a, until - 0.35, until);
    const shake = 0.04 * near * Math.sin(s.time * 70 + seed);
    const mid = long * (0.88 * up - 0.5);
    const p: Place3 = [x + dir[0] * mid * 0.6 + shake, g + mid, z + dir[2] * mid * 0.6];
    s.relics.crystal.put(p, dir, seed * 2.1, long, long * 0.85, 0.35 + 1.5 * Math.exp(-a * 5) + 1.7 * near * near);
    return;
  }
  const b = a - until;
  if (b > 0.7) return;
  for (let i = 0; i < 2; i++) {
    const j = seed * 3 + i;
    const t2 = turn + (dice(j, 2) - 0.5) * 2;
    const r = (3 + 5 * dice(j, 3)) * b;
    const y = g + long * (0.3 + 0.4 * dice(j, 4)) + (3 + 4 * dice(j, 5)) * b - 0.5 * PULL * b * b;
    const size = long * 0.3 * fade(b, 0.7);
    if (y > g)
      s.relics.crystal.put(
        [x + Math.cos(t2) * r, y, z + Math.sin(t2) * r],
        [Math.sin(b * 14 + j), Math.cos(b * 14 + j), 0.3],
        j,
        size,
        size,
        1.5,
      );
  }
  s.glow(x, g + long * 0.4, z, long * 0.9, VIOLET, 1.2 * fade(b, 0.16));
}
/** Motes that hang and wink where he has burned. */
function motes(s: Tempest, n: Note, a: number, r: number, many: number, life: number): void {
  if (a > life) return;
  for (let i = 0; i < many; i++) {
    const j = n.seed + i;
    const turn = i * 2.4;
    const far = r * Math.sqrt(dice(j, 1)) * out3(a * 6);
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    const y = groundY(x, z) + 0.2 + (1 + 3.4 * dice(j, 2)) * out3(a * 1.6);
    s.glow(x, y, z, 0.3, i % 4 ? VIOLET : STARLIGHT, 2 * fade(a, life) * (0.6 + 0.4 * Math.sin(s.time * 13 + i * 2)));
  }
}
const FLAMES = [VIOLET, ROSE, VIOLET, DEEP];
/** Violet fire out of the jaws. Path: how long, and the point it burns, if it aims at one. */
export const starfire: Show = (s, n, a) => {
  const [life, tx, ty, tz] = n.path;
  const [gx, gz] = tx === undefined ? [n.x + Math.sin(n.yaw) * n.size, n.z + Math.cos(n.yaw) * n.size] : [tx, tz];
  const gy = ty ?? groundY(gx, gz);
  const [dx, dy, dz] = [gx - n.x, gy + 0.3 - n.y, gz - n.z];
  const d = Math.hypot(dx, dy, dz) || 1;
  if (a < life + 0.12) {
    const u = a < life ? 0.12 : 0.12 + ((a - life) / 0.12) * 0.85;
    const reach = d * Math.min(1, a / 0.07);
    for (let i = 0; i < 4; i++) {
      const j = n.seed + i;
      const [wx, wy, wz] = [(dice(j, 1) - 0.5) * 0.2, (dice(j, 2) - 0.5) * 0.14, (dice(j, 3) - 0.5) * 0.2];
      s.jet(
        n.x,
        n.y,
        n.z,
        dx / d + wx,
        dy / d + wy,
        dz / d + wz,
        reach * (1.12 - i * 0.12),
        1.5 + i * 0.45,
        FLAMES[i],
        j,
        u,
      );
    }
    s.glow(n.x, n.y, n.z, 2.6, VIOLET, 1.1 * (1 - u));
  }
  const b = a - 0.07;
  if (b <= 0) return;
  if (b < 0.1) s.fire.field.ring(gx, gz, 0, 1.9, 0, 0, 0.6, 1);
  s.glow(gx, gy + 0.8, gz, 4.2, VIOLET, 1.2 * fade(b, 0.3));
  for (let i = 0; i < 5; i++) {
    const turn = i * 1.257 + n.seed;
    const r = 0.5 + 1.2 * dice(n.seed + i, 4);
    shoot(
      s,
      gx + Math.cos(turn) * r,
      gz + Math.sin(turn) * r,
      turn,
      b - i * 0.03,
      1 + 1.1 * dice(n.seed + i, 5),
      n.seed + i,
      1.25,
    );
  }
  motes(s, { ...n, x: gx, z: gz }, b, 2, 8, 1.6);
};
/** Two rows of crystal teeth that shut where his jaws do. */
export const gnash: Show = (s, n, a) => {
  if (a > 0.45) return;
  const shut = Math.min(1, a / 0.06) ** 2;
  const [rx, rz] = [Math.cos(n.yaw), -Math.sin(n.yaw)];
  for (let i = 0; i < 5; i++) {
    const off = (i - 2) * 0.62;
    const bow = -0.18 * (i - 2) ** 2;
    for (const up of [1, -1]) {
      const y = n.y + up * (0.55 + 1.7 * (1 - shut));
      const p: Place3 = [n.x + rx * off + Math.sin(n.yaw) * bow, y, n.z + rz * off + Math.cos(n.yaw) * bow];
      const size = (1.5 - 0.16 * Math.abs(i - 2)) * fade(a, 0.45) ** 0.4;
      s.relics.crystal.put(p, [0, -up, 0], i, size, size * 0.6, 1.6);
    }
  }
  s.glow(n.x, n.y, n.z, 3, VIOLET, 1.4 * fade(a, 0.14));
  motes(s, n, a, 2.2, 8, 0.45);
};
/** He is the star: a crown of crystal in three circles, higher towards the middle, that bursts as one. */
export const crown: Show = (s, n, a) => {
  s.glow(n.x, n.y + 1.6, n.z, n.size * 1.5, VIOLET, 2 * fade(a, 0.24));
  s.glow(n.x, n.y + 1.6, n.z, n.size * 0.7, STARLIGHT, 1.8 * fade(a, 0.12));
  if (a < 0.1) s.fire.field.ring(n.x, n.z, 0, n.size * 0.75, 0, 0, 1, 1);
  for (let k = 0; k < 3; k++) {
    const many = 7 + k * 5;
    const r = 2.6 + k * 2.4;
    for (let i = 0; i < many; i++) {
      const j = n.seed + i * 3 + k * 61;
      const turn = ((i + 0.7 * dice(j, 1)) / many) * 6.283;
      const far = r * (0.9 + 0.22 * dice(j, 2));
      const long = (4.4 - 1.05 * k) * (0.65 + 0.5 * dice(j, 3));
      const born = 0.02 + k * 0.05 + 0.03 * dice(j, 4);
      shoot(
        s,
        n.x + Math.cos(turn) * far,
        n.z + Math.sin(turn) * far,
        turn,
        a - born,
        long,
        j,
        CROWN - born + k * 0.03,
      );
    }
  }
  for (let i = 0; i < 8; i++)
    plate(s, n.x + Math.cos(i * 0.785) * 2, n.z + Math.sin(i * 0.785) * 2, i * 0.785, a, 1.1, n.seed + i, 0);
  for (let i = 0; i < 14; i++) {
    const turn = i * 0.449;
    const far = n.size * (0.3 + 0.8 * out3(a * 4));
    s.dust(
      n.x + Math.cos(turn) * far,
      n.y + 0.7 + a * 1.2,
      n.z + Math.sin(turn) * far,
      1.8 + a * 2.6,
      n.seed + i,
      0.1 + a * 0.6,
      [0.2, 0.15, 0.24],
    );
  }
  const b = a - CROWN;
  if (b > 0) {
    s.ring(n.x, n.y, n.z, n.size * (0.5 + 0.6 * out3(b * 7)), VIOLET, n.seed, b / 0.35);
    s.glow(n.x, n.y + 2, n.z, n.size, ROSE, 1.3 * fade(b, 0.18));
  }
  motes(s, n, a, n.size, 34, 3);
};
/** Smaller stars that fall with him: lumps of iron with violet in the cracks, each at its own place in the train. */
function train(s: Tempest, f: Fighter, p: Place3, u: number): void {
  const [dx, dz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
  for (let i = 0; i < 7; i++) {
    const turn = i * 0.898 + s.time * 5;
    const r = 1.9 + 1.3 * dice(i, 1);
    const behind = 1.5 + 4.5 * dice(i, 2);
    const q: Place3 = [
      p[0] - dx * behind + dz * Math.cos(turn) * r,
      p[1] + behind * 0.8 + Math.sin(turn) * r,
      p[2] - dz * behind - dx * Math.cos(turn) * r,
    ];
    const size = (0.7 + 0.9 * dice(i, 3)) * Math.min(1, u * 5);
    s.relics.core.put(q, [Math.sin(turn), 1, Math.cos(turn)], turn, size, size, 1.7);
    s.jet(...q, -dx * 0.75, 0.7, -dz * 0.75, 4.2, 1.2, i % 2 ? VIOLET : ROSE, i, 0.25);
  }
}
/** Light gathered in the jaws, lumps circling as he hangs, then the fall. */
export function drakeAura(s: Tempest, f: Fighter, b: Body): void {
  if (f.clip !== 'Skill' && f.clip !== 'Breath') return;
  inhale(s, f, on(b, MAW));
  if (f.clip !== 'Skill') return;
  const p = on(b, HEART);
  if (f.t > 1.9 && f.t < 2.42) escort(s, f, p);
  if (f.t < 2.42 || f.t > 2.78) return;
  const fall = way(f.t, 2.42, 2.75);
  s.glow(...p, 5, VIOLET, 1.1);
  train(s, f, p, fall);
  const [dx, dz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
  for (let i = 0; i < 8; i++) {
    const [wx, wz] = [(dice(i, 2) - 0.5) * 0.6, (dice(i, 3) - 0.5) * 0.6];
    s.jet(...p, -dx * 0.75 + wx, 0.8, -dz * 0.75 + wz, 8 + 4 * dice(i, 4), 3, FLAMES[i % 4], i, 0.2);
  }
}
function inhale(s: Tempest, f: Fighter, jaws: Place3): void {
  const u = way(f.t, 0.15, f.clip === 'Skill' ? 1.45 : 0.85);
  if (u >= 1) return;
  s.glow(...jaws, 0.6 + 2.4 * u * u, VIOLET, 0.4 + 1.2 * u);
  for (let i = 0; i < 14; i++) {
    const v = (f.t * (1.2 + u) + dice(i, 1)) % 1;
    const r = (1 - v) ** 1.4 * 2.6;
    const turn = i * 2.4 + v * 2;
    const p: Place3 = [jaws[0] + Math.cos(turn) * r, jaws[1] + (dice(i, 3) - 0.5) * r, jaws[2] + Math.sin(turn) * r];
    s.glow(...p, 0.18 + 0.2 * v, i % 3 ? VIOLET : STARLIGHT, 1.6 * v * u);
  }
}
/** The lumps he called circle him while he hangs. */
function escort(s: Tempest, f: Fighter, p: Place3): void {
  const born = way(f.t, 1.9, 2.2);
  for (let i = 0; i < 7; i++) {
    const turn = i * 0.898 + f.t * 9;
    const r = 4.6 - 1.9 * born;
    const size = (0.7 + 0.9 * dice(i, 3)) * born;
    const q: Place3 = [p[0] + Math.cos(turn) * r, p[1] + 0.8 * Math.sin(turn * 2), p[2] + Math.sin(turn) * r];
    s.relics.core.put(q, [0.3, 1, 0], turn * 2, size, size, 0.4 + born);
  }
}
