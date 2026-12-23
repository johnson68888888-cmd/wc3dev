// Seven as one: his shadow runs out from under him in six, they stand up round their prey and cut through it one after
// the other, faster and faster; all go up together and come down as one stroke.
import { SEVEN } from '../data/calamity-sun.ts';
import { blobPush } from '../fx/bars.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import type { Brood } from './brood.ts';
import { CORONA, coronaRing, stirred, unit } from './crags.ts';
import { SHADES } from './shades.ts';
import { brokeAt, dustWall, type OmenShow, plates } from './show-kit.ts';
import { laneOf, vaultWay } from './sun-acts.ts';

/** How each of them strikes: the clip, the second it is wound up at, that of the blow, and the end of its
 * follow-through;
 *  `cuts`: how the fire off its blade lies, 0 level .. pi/2 upright. */
const STYLES = [
  { clip: 'Reap', wound: 0.48, hit: 0.6, ends: 0.92, cuts: [0.12] },
  { clip: 'Stab', wound: 0.36, hit: 0.5, ends: 0.66, cuts: [1.57, 0] },
  { clip: 'Pyre', wound: 0.72, hit: 0.9, ends: 1.04, cuts: [1.57] },
  { clip: 'Upcut', wound: 0.36, hit: 0.52, ends: 0.7, cuts: [-1.1] },
  { clip: 'Whirl', wound: 0.36, hit: 0.56, ends: 0.78, cuts: [0, 0.35] },
  { clip: 'Reap', wound: 0.98, hit: 1.14, ends: 1.5, cuts: [0.7, -0.7] },
] as const;
const smooth = (u: number): number => u * u * (3 - 2 * u);
const mixTurn = (a: number, b: number, u: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
/** Seconds at which shadow `i` begins to rise, and by when it stands. */
const rises = (i: number): number => 0.38 + 0.05 * i;
const STANDS = 0.5;
/** How far along its lane it is, 0 where it stood up .. 1 where it comes to rest. */
const dashed = (i: number, a: number): number => smooth(unit((a - SEVEN.strikes[i] + 0.12) / 0.2));

/** Its shadow on the way out from under his sword. */
function runs(o: Omen, i: number, a: number): void {
  const { x, z } = laneOf(o, i);
  const [mx, mz] = o.path;
  const [head, tail] = [unit(a / 0.36), unit((a - 0.3) / 0.5)];
  for (let k = 0; k < 9; k++) {
    const u = tail + (head - tail) * (k / 8);
    // it winds like something alive
    const bend = Math.sin(u * 7 + i * 2 - a * 9) * 1.6 * u * (1 - u) * 2;
    const [px, pz] = [mx + (x - mx) * u, mz + (z - mz) * u];
    const d = Math.hypot(x - mx, z - mz) || 1;
    const [qx, qz] = [px + ((z - mz) / d) * bend, pz - ((x - mx) / d) * bend];
    if (head > tail) blobPush(qx, groundY(qx, qz), qz, 1.1 + 1.6 * u);
  }
}
/** Where it will cut, on the ground, until it has. */
function warns(s: Brood, o: Omen, i: number, a: number): void {
  const t = a - SEVEN.strikes[i];
  if (t < -0.55 || t > 0.12) return;
  const { x, z, turn } = laneOf(o, i);
  const u = unit((t + 0.55) / 0.35);
  const far = SEVEN.long * u;
  const [fx, fz] = [x + Math.sin(turn) * far, z + Math.cos(turn) * far];
  const wide = 0.25 + 0.5 * u * u;
  s.air.beam([x, groundY(x, z) + 0.15, z], [fx, groundY(fx, fz) + 0.15, fz], wide, CORONA, i + 3, 0.25);
}
/** What its blade leaves: fire that flies through, and burns on along the lane. */
function cuts(s: Brood, o: Omen, i: number, a: number): void {
  const t = a - SEVEN.strikes[i];
  if (t <= 0 || t > 1.6) return;
  const { x, z, turn } = laneOf(o, i);
  const at = (d: number): [number, number] => [x + Math.sin(turn) * d, z + Math.cos(turn) * d];
  const left = unit(1 - (t - 0.16) / 0.24);
  if (left > 0)
    for (const [k, tilt] of STYLES[i].cuts.entries()) {
      const [px, pz] = at(6 + SEVEN.long * 0.8 * (1 - Math.exp(-t * 14)));
      const wide = 9.5 - 1.5 * k;
      s.sunFire.slash([px, groundY(px, pz) + 6, pz], turn, tilt, wide, wide * 1.5, left, 1.25, o.seed + i * 5 + k);
    }
  for (let k = 0; k < 4; k++) {
    const [px, pz] = at(4 + (SEVEN.long - 6) * (k / 3));
    const b = t - 0.025 * k;
    coronaRing(s, px, pz, b, { r: 0.7, long: 2.8, yaw: turn, high: 6.5, out: 0.8 }, o.seed + i * 31 + k);
    if (k % 2) stirred(s, px, pz, b, 1.8, 4, i * 31 + k);
  }
  camShake(0.07 * Math.exp(-t * 9));
}
/** Shadow `i` itself, `a` seconds after the sword went into the ground; `cut`: since he was broken off, or -1. */
function stand(s: Brood, o: Omen, i: number, a: number, cut: number): void {
  const now = cut >= 0 ? a - cut : a;
  const b = now - rises(i);
  if (b <= 0 || cut > 0.45) return;
  const style = STYLES[i];
  const strike = SEVEN.strikes[i];
  const lane = laneOf(o, i);
  const d = SEVEN.long * dashed(i, now);
  let [x, z, yaw] = [lane.x + Math.sin(lane.turn) * d, lane.z + Math.cos(lane.turn) * d, lane.turn];
  const { crouch, up, slam } = SEVEN;
  const hot = 0.5 + 1.6 * Math.exp(-Math.abs(now - strike) * 5);
  const gone = Math.max(1 - unit(b / STANDS), cut >= 0 ? unit(cut / 0.45) : 0);
  const base = { gone, hot };
  if (now < crouch) {
    const y = groundY(x, z) - 9 * (1 - smooth(unit(b / STANDS))) ** 2;
    const blow = style.hit + now - strike;
    // wound up it goes on drawing back a little; afterwards it holds the end of its stroke and burns
    const t = Math.min(
      style.ends + 0.02 * Math.sin(now * 5),
      Math.max(style.wound - 0.05 * unit((strike - now) / 1.5), blow),
    );
    s.shades.show(i, { ...base, clip: style.clip, t, blend: 1, x, y, z, yaw });
    return;
  }
  const middle = Math.atan2(o.x - x, o.z - z);
  const turned = smooth(unit((now - crouch) / 0.35));
  yaw = mixTurn(yaw, middle, turned);
  // over the middle in a ring that closes, and one after the other into him
  const rise = smooth(unit((now - crouch - 0.3) / (up - crouch - 0.3)));
  const [cx, cz] = [o.x - Math.sin(middle) * 13, o.z - Math.cos(middle) * 13];
  [x, z] = [x + (cx - x) * rise, z + (cz - z) * rise];
  const joins = up + 0.03 + 0.045 * i;
  const w = unit((now - joins) / 0.1);
  if (w >= 1 || now > slam) return;
  const him = vaultWay(o, now);
  [x, z] = [x + (him.x - x) * w * w, z + (him.z - z) * w * w];
  yaw = mixTurn(yaw, o.yaw, w);
  const t = SEVEN.stabs + now;
  s.shades.show(i, {
    ...base,
    hot: 1 + 2 * w,
    clip: 'Seven',
    t,
    blend: (now - crouch) / 0.22,
    x,
    y: groundY(x, z),
    z,
    yaw,
  });
}
/** Fire and stones are drawn up after them while they hang there. */
function drawn(s: Brood, o: Omen, a: number): void {
  const b = a - SEVEN.crouch - 0.25;
  const left = unit((SEVEN.slam - a) / 0.15);
  if (b <= 0 || left <= 0) return;
  for (let i = 0; i < 70; i++) {
    const t = b - 0.4 * dice(i, 1);
    if (t <= 0) continue;
    const r = 2 + 11 * Math.sqrt(dice(i, 2)) * (1 - 0.35 * unit(t));
    const turn = dice(i, 3) * 6.28 + 2.2 * t;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const y = groundY(x, z) + 26 * t * t * (0.4 + 0.6 * dice(i, 4));
    const size = (0.3 + 0.7 * dice(i, 5) ** 2) * left;
    if (i % 3) s.corona.gob(x, y, z, 0, 9 + 20 * t, 0, size * 0.8, 0.8);
    else
      s.air.relics.block.put([x, y, z], [Math.sin(t * 5 + i), Math.cos(t * 5 + i), 0.3], i, size * 1.5, size * 1.2, 0);
  }
  camShake(0.03 * unit(b * 2));
}
/** The one stroke of all seven: fire runs outwards wave behind wave, and the crust with it. */
function crater(s: Brood, o: Omen, b: number): void {
  if (brokeAt(o, b + SEVEN.slam) >= 0 || b > 2.6) return;
  if (b < 0.35) s.air.glow(o.x, o.y + 4, o.z, 15, CORONA, 1.2 * (1 - b / 0.35));
  for (let k = 0; k < 3; k++) {
    const t = b - 0.02 - 0.14 * k;
    if (k < 2) coronaRing(s, o.x, o.z, t, { r: 3 + 5 * k, high: 17 - 4 * k, out: 7 }, o.seed + 200 + k * 31);
    plates(s, o.x, o.z, 5 + 5.5 * k, t, 12 + 6 * k, 3.8 - 0.5 * k, o.seed + 300 + k * 31);
  }
  dustWall(s, o.x, o.z, 8, 22, b, 60, 3.4, o.seed);
  s.hurl(o.x, o.z, 3, b, 26, 24, 1.7, o.seed + 400);
  for (let i = 0; i < SHADES; i++) {
    // where each of the six went into him the fire breaks out a second time
    for (let k = 0; k < 2; k++) {
      const turn = o.yaw + ((i + k / 2) * Math.PI) / 3;
      const [x, z] = [o.x + Math.sin(turn) * (11 + 5 * k), o.z + Math.cos(turn) * (11 + 5 * k)];
      coronaRing(s, x, z, b - 0.16 - 0.16 * k, { r: 1.5, high: 13 - 4 * k, out: 2.6 }, o.seed + i * 11 + k * 5);
    }
  }
  camShake(0.3 * Math.exp(-b * 3.6));
}
export const sevenShow: OmenShow = (s, o, a) => {
  if (a > SEVEN.slam) return crater(s, o, a - SEVEN.slam);
  const cut = brokeAt(o, a);
  const [mx, mz] = o.path;
  coronaRing(s, mx, mz, a, { r: 1.8, high: 9, out: 2 }, o.seed);
  plates(s, mx, mz, 3, a, 9, 2.4, o.seed);
  dustWall(s, mx, mz, 1.5, 8, a, 24, 1.8, o.seed);
  camShake(0.1 * Math.exp(-a * 6));
  for (let i = 0; i < SHADES; i++) {
    if (cut < 0 && a < 1) runs(o, i, a);
    if (cut < 0) warns(s, o, i, a);
    if (cut < 0 || a - cut > SEVEN.strikes[i]) cuts(s, o, i, a);
    stand(s, o, i, a, cut);
    const { x, z } = laneOf(o, i);
    if (cut < 0) stirred(s, x, z, a - rises(i), 2, 4, i * 17);
  }
  if (cut < 0) drawn(s, o, a);
};
