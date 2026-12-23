// What goes on before the citadel: the bones of the field crawl home into it while the emperor grows, and the masonry,
// dust and splinters his shoulders drive out over the forecourt.
import { emperorClip } from '../data/calamity-emperor.ts';
import { dice } from '../fx/dice.ts';
import { throwRock } from '../fx/thrown.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { BONE, type Brood, CLOD } from './brood.ts';
import type { Curl } from './finger-bones.ts';
import { nestSpot } from './nest.ts';
import { spent } from './show-kit.ts';
import { BREAKOUT } from './wall-break.ts';

/** Seconds after the nest opens at which both his hands come down before the citadel. */
export const SLAM = emperorClip('Birth').hits?.[3] ?? 3;
const BONES = 170;
/** Where bone `i` is at `u` of its way: over the field in runnels, up the steps, and in between the bars. */
function onItsWay(i: number, u: number): [number, number, number] {
  const lane = (i % 5) - 2 + (dice(i, 1) - 0.5) * 0.7;
  const far = 1 - u;
  const wind = Math.sin(u * 9 + lane * 2) * 1.6 * far;
  const [x, z] = nestSpot(15.5 + 34 * far ** 1.25, lane * (1.1 + 8.5 * far) + wind);
  const climbs = Math.max(0, u - 0.84) / 0.16;
  const hop = 0.7 * Math.abs(Math.sin(u * 40 + i)) * (0.35 + 0.65 * dice(i, 2));
  return [x, groundY(x, z) + 0.18 + hop * (1 - climbs) + climbs * (1 + 7 * dice(i, 3)), z];
}
export function bonesHome(s: Brood, now: number, force: number): void {
  // every beat from inside tugs at all of them
  const beat = now / 1.05;
  const tug = Math.floor(beat) + spent((beat % 1) * 5);
  for (let i = 0; i < BONES; i++) {
    if (dice(i, 9) > force * 1.5) continue;
    const u = (tug * 0.1 * (0.8 + 0.5 * dice(i, 4)) + now * 0.04 + dice(i, 5)) % 1;
    const p = onItsWay(i, u);
    const q = onItsWay(i, Math.min(1, u + 0.02));
    const to: [number, number, number] = [q[0] - p[0], q[1] - p[1] + 0.12, q[2] - p[2]];
    const grown = Math.min(1, u * 12, (1 - u) * 25);
    s.fingers.shard(p, to, (0.8 + 1.7 * dice(i, 6) ** 2) * grown, i % 4);
    if (i % 5 === 0) s.dust(p[0], p[1] + 0.2, p[2], 0.7, i, 0.35 + 0.5 * (beat % 1), i % 2 ? CLOD : BONE);
  }
}
/** `b` seconds after the wall burst. */
export function burstShow(s: Brood, b: number): void {
  if (b <= 0 || b > 2.6) return;
  camShake(0.09 * Math.exp(-b * 5));
  for (let i = 0; i < 70; i++) {
    const side = (dice(i, 1) - 0.5) * 2;
    const run = spent(b * 3.4) * (5 + 11 * dice(i, 2));
    const [x, z] = nestSpot(16 + run, side * (6 + run * 0.7));
    const y = 1 + 15 * dice(i, 3) * Math.exp(-b * 1.3);
    s.dust(x, groundY(x, z) + y, z, 2 + b * 3, i, 0.04 + b * 0.37, i % 4 ? CLOD : BONE);
  }
  for (const [k, side] of [-4, 0, 4].entries()) {
    const [x, z] = nestSpot(18, side);
    s.hurl(x, z, 1.5, b, 12, 13, 1.7, 900 + k * 40);
    s.air.fire.stand(x, z, 0);
    throwRock(s.air.fire, 0, 0, b, 18, 0.7, 12, 950 + k * 40, 0);
  }
  for (let i = 0; i < 40; i++) {
    const [v, lift] = [6 + 13 * dice(i, 4), 4 + 9 * dice(i, 5)];
    const y = 6 * dice(i, 6) + lift * b - 10 * b * b;
    if (y < -0.3) continue;
    const [x, z] = nestSpot(17 + v * b, (dice(i, 7) - 0.5) * (9 + 14 * b));
    const spin = b * (6 + 6 * dice(i, 8)) + i;
    s.fingers.shard([x, groundY(x, z) + y, z], [Math.cos(spin), Math.sin(spin), 0.4], 0.8 + 1.4 * dice(i, 9), i % 4);
  }
}
/** The wall gives round his hands: mortar runs out of every joint, more and more of it. */
export function strainShow(s: Brood, a: number, strain: number): void {
  if (a < 1.1 || a > BREAKOUT) return;
  camShake(0.022 * strain);
  for (let i = 0; i < 54; i++) {
    if (dice(i, 1) > 0.25 + strain) continue;
    const u = (a * (1.3 + dice(i, 2)) + dice(i, 3)) % 1;
    const [x, z] = nestSpot(16.4 + 0.8 * dice(i, 4) + u * 0.8, (dice(i, 5) - 0.5) * 15);
    const y = 2 + 14 * dice(i, 6) - 8 * u * u;
    if (y < 0.2) continue;
    s.dust(x, groundY(x, z) + y, z, 0.5 + 1.1 * u, i, 0.12 + 0.8 * u, i % 3 ? CLOD : BONE);
    const size = 0.16 + 0.34 * dice(i, 7);
    if (i % 2) s.air.fire.rock.push(x, groundY(x, z) + y, z, size, size, size, i, u * 7, u * 5 + i, 0);
  }
}
const RIBS = 8;
/** Where his hands strike, the dead stand up for him: two rows of ribs break out along the forecourt, bow over it and
 *  fall to pieces. `b`: seconds since the blow. */
export function avenue(s: Brood, b: number): void {
  if (b <= 0 || b > 4) return;
  const [c0, c1] = [nestSpot(20, 0), nestSpot(20, 1)];
  const [rx, rz] = [c1[0] - c0[0], c1[1] - c0[1]];
  for (let i = 0; i < RIBS * 2; i++) {
    const [k, side] = [i >> 1, i % 2 ? 1 : -1];
    const t = b - 0.05 - k * 0.07;
    if (t <= 0) continue;
    const [x, z] = nestSpot(21 + k * 3.5 + dice(i, 1), side * (8.6 + 1.2 * dice(i, 2)));
    const up = 1 - Math.exp(-t * 11);
    const loose = t - 1.7 - 0.06 * k;
    const bow = 0.5 * Math.min(1, t * 1.6) ** 2;
    const curl: Curl = [-0.42 + 0.2 * bow, 0.25 + 0.3 * bow, 0.35 + 0.35 * bow, 0.4 + 0.3 * bow];
    const size = 1.55 + 0.45 * dice(i, 3);
    const y = groundY(x, z);
    s.fingers.finger([x, y - 7 * (1 - up) - 0.4, z], [0, 1, 0], [-rx * side, 0, -rz * side], size, curl, loose);
    if (t > 1.5) continue;
    s.hurl(x, z, 0.5, t, 4, 9, 1.2, 1200 + i * 30);
    for (let n = 0; n < 5; n++) {
      const r = spent(t * 5) * (1 + 2 * dice(i, n + 5));
      const at = [x + Math.sin(n * 2.4) * r, z + Math.cos(n * 2.4) * r];
      s.dust(
        at[0],
        groundY(at[0], at[1]) + 0.5 + t,
        at[1],
        1.2 + 2 * t,
        i * 7 + n,
        0.06 + t * 0.6,
        n % 2 ? CLOD : BONE,
      );
    }
  }
}
