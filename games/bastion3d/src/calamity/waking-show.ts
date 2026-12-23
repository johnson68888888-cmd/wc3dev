// How the fallen emperor wakes: all light round him is drawn into his chest, a black sun swells out of it and closes
// over him, and for a moment there is nothing else. Then it leaps behind him and its corona breaks loose.
// The black sun itself is drawn with his body, see black-sun.ts.
import { GROWN } from '../data/calamity-eclipse.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { CORONA, coronaRing, unit } from './crags.ts';
import { brokeAt, dustWall, type OmenShow, plates, spent, TAU } from './show-kit.ts';

/** Metres over the ground the light goes to. */
const HEART = 9.5;
/** Seconds the light runs in for. */
const DRAWN = 1.45;

/** Light and clods of earth wind in towards his chest, faster the nearer they come. */
function drawnIn(s: Brood, o: Omen, a: number): void {
  for (let i = 0; i < 110; i++) {
    const t = a - (DRAWN - 0.55) * dice(i, 1);
    const u = unit(t / 0.55);
    if (t <= 0 || u >= 1) continue;
    const near = (1 - u ** 1.8) * (9 + 9 * dice(i, 2));
    const turn = dice(i, 3) * TAU + 2.6 * u * u;
    const high = 1 + 17 * dice(i, 4);
    const y = o.y + high + (HEART - high) * u ** 1.5;
    const [sn, c] = [Math.sin(turn), Math.cos(turn)];
    const v = 12 + 34 * u;
    const size = 0.75 * (0.35 + 0.65 * dice(i, 5)) * unit(u * 6);
    s.corona.gob(
      o.x + sn * near,
      y,
      o.z + c * near,
      -sn * v + c * v * 0.5,
      (HEART - high) * 2,
      -c * v - sn * v * 0.5,
      size,
      0.75 + 0.35 * u,
    );
  }
  for (let i = 0; i < 40; i++) {
    const t = a - 0.15 - 0.6 * dice(i, 6);
    const u = unit(t / 0.75);
    if (t <= 0 || u >= 1) continue;
    const r = (5 + 9 * dice(i, 7)) * (1 - u ** 2.4);
    const turn = dice(i, 8) * TAU + 1.6 * u * u;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const long = (0.7 + 1.5 * dice(i, 9) ** 2) * unit((1 - u) * 5);
    const spin = u * 6 + i;
    s.air.relics.block.put(
      [x, groundY(x, z) + HEART * u ** 1.4, z],
      [Math.sin(spin), Math.cos(spin), Math.cos(i)],
      i,
      long,
      long * 0.8,
      0,
    );
    if (i % 2) s.dust(x, groundY(x, z) + 0.5 + 5 * u, z, 1.6, i, 0.15 + 0.75 * u, CLOD);
  }
}
export const shroudShow: OmenShow = (s, o, a) => {
  if (a > DRAWN + 0.3 || brokeAt(o, a) >= 0) return;
  drawnIn(s, o, a);
  camShake(0.045 * unit(a / DRAWN));
};
/** Tongues of fire thrown out of the sun on all sides, long at first and soon spent. */
function flares(s: Brood, o: Omen, a: number): void {
  for (let i = 0; i < 150; i++) {
    const t = a - 0.12 * dice(i, 1);
    const life = 0.45 + 0.6 * dice(i, 2);
    if (t <= 0 || t > life) continue;
    const turn = dice(i, 3) * TAU;
    const up = -0.35 + 1.75 * dice(i, 4);
    const v = 24 + 34 * dice(i, 5);
    const far = 4 + (v * spent(t * 3.4)) / 3.4;
    const [flat, high] = [Math.cos(up), Math.sin(up)];
    const y = HEART * GROWN + high * far - 7 * t * t;
    if (y < 0.5) continue;
    const now = v * Math.exp(-3.4 * t);
    const [x, z] = [Math.sin(turn) * flat, Math.cos(turn) * flat];
    const size = 1.25 * (0.3 + 0.7 * dice(i, 6) ** 2) * unit((life - t) * 3.5);
    s.corona.gob(
      o.x + x * far,
      o.y + y,
      o.z + z * far,
      x * now,
      high * now - 14 * t,
      z * now,
      size,
      1.05 - 0.2 * (t / life),
    );
  }
}
/** The corona breaks loose: fire out of the sun on all sides, and a wave of it over the ground. */
export const ariseShow: OmenShow = (s, o, a) => {
  if (a > 3) return;
  flares(s, o, a);
  coronaRing(s, o.x, o.z, a, { r: 2.4, high: 20, out: 2.6 }, o.seed);
  for (let k = 0; k < 3; k++) {
    const age = a - 0.07 * k;
    if (age <= 0) continue;
    const r = 2.5 + (10 - 2.6 * k) * spent(age * 4.5);
    const [high, seed] = [4.5 + 3 * k, o.seed + k * 37];
    s.corona.curtain({
      x: o.x,
      z: o.z,
      yaw: k,
      rx: r,
      rz: r,
      high,
      out: 2.4,
      age,
      rise: 0.08,
      hang: 0.12,
      fall: 0.6,
      run: 0,
      seed,
    });
  }
  dustWall(s, o.x, o.z, 3, 14, a, 54, 2.7, o.seed);
  plates(s, o.x, o.z, 6, a, 14, 2.8, o.seed);
  s.hurl(o.x, o.z, 4, a, 30, 17, 1.7, o.seed);
  if (a < 0.35) s.air.glow(o.x, o.y + HEART * GROWN, o.z, 11, CORONA, 1.7 * (1 - a / 0.35));
  camShake(0.22 * Math.exp(-a * 4));
};
