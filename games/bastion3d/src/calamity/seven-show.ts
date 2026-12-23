// Seven as one: he is gone; six shadows of black fire tear through his prey from every side, faster and faster; he
// stands before them, their fire runs back into his sword, and he cuts the air itself. The cut opens, swallows, and
// slams shut.
import { SEVEN } from '../data/calamity-sun.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import type { Brood } from './brood.ts';
import { CORONA, coronaRing, from, stirred, unit } from './crags.ts';
import type { RiftLook } from './rift.ts';
import { SHADES } from './shades.ts';
import { brokeAt, dustWall, type OmenShow, plates, TAU } from './show-kit.ts';
import { laneOf } from './sun-acts.ts';

/** How each of them strikes: the clip and the second of its blow; `cuts`: how the fire off its blade lies, 0 level ..
 *  pi/2 upright. */
const STYLES = [
  { clip: 'Reap', hit: 0.6, cuts: [0.12] },
  { clip: 'Stab', hit: 0.5, cuts: [1.57] },
  { clip: 'Upcut', hit: 0.52, cuts: [-1.1] },
  { clip: 'Pyre', hit: 0.9, cuts: [1.4] },
  { clip: 'Whirl', hit: 0.56, cuts: [0] },
  { clip: 'Reap', hit: 1.14, cuts: [-0.7] },
] as const;
/** Seconds before and after its blow that a shadow is to be seen. */
const [COMES, GOES] = [0.1, 0.13];
type Way = readonly [number, number, number];

/** How far along its lane a shadow is `t` seconds after its blow: in like a bolt, almost still in the blow, and out. */
function flown(t: number): number {
  const half = SEVEN.long / 2;
  const slow = 26 * t;
  if (Math.abs(t) < 0.045) return half + slow;
  const u = t < 0 ? unit((-t - 0.045) / (COMES - 0.045)) : unit((t - 0.045) / (GOES - 0.045));
  return half + slow + Math.sign(t) * (half - 4) * u ** 1.3;
}
function darts(s: Brood, o: Omen, i: number, a: number): void {
  const t = a - SEVEN.strikes[i];
  if (t < -COMES || t > GOES) return;
  const { x, z, turn } = laneOf(o, i);
  const d = flown(t);
  const [px, pz] = [x + Math.sin(turn) * d, z + Math.cos(turn) * d];
  const rush = unit((Math.abs(t) - 0.03) / 0.05);
  s.shades.show(i, {
    clip: STYLES[i].clip,
    t: STYLES[i].hit + t * 0.8,
    x: px,
    y: groundY(px, pz),
    z: pz,
    yaw: turn,
    gone: t < 0 ? 0.3 * rush : unit(t / GOES) ** 2,
    smear: 9 + 12 * rush,
    hot: 1.3,
  });
}
/** The place of his sword as he draws it back. */
function hilt(o: Omen): Way {
  const [x, z] = from(o, -SEVEN.stands, 3);
  return [x, groundY(x, z) + 9, z];
}
/** Black and gold, what its flight leaves hanging in the air, until he calls it back into the sword. */
function residue(s: Brood, o: Omen, i: number, a: number): void {
  const t = a - SEVEN.strikes[i];
  if (t < -0.02) return;
  const { x, z, turn } = laneOf(o, i);
  const [hx, hy, hz] = hilt(o);
  const u = unit((a - SEVEN.back - 0.03 * i) / 0.3);
  if (u >= 1) return;
  const run = SEVEN.long * (0.35 + 0.6 * unit((t + 0.02) / 0.14));
  const [px, pz] = [x + Math.sin(turn) * run, z + Math.cos(turn) * run];
  const w = u * u * u;
  // it swings round on its way back to him
  const side = 9 * Math.sin(u * Math.PI) * (i % 2 ? 1 : -1);
  const back = Math.atan2(hx - px, hz - pz);
  const at: Way = [
    px + (hx - px) * w + Math.cos(back) * side,
    groundY(px, pz) + 5 + 0.6 * i + (hy - groundY(px, pz) - 5) * w,
    pz + (hz - pz) * w - Math.sin(back) * side,
  ];
  const face = u > 0 ? back : turn;
  const deep = (u > 0 ? 24 : SEVEN.long * 0.9 * unit((t + 0.02) / 0.12)) * (1 - 0.5 * w);
  const left = 0.42 + 0.58 * Math.exp(-Math.max(0, t) * 5);
  s.sunFire.slash(at, face, STYLES[i].cuts[0], 2.3 * (1 - 0.6 * w), deep, left, 1.1 + 0.7 * w, o.seed + i * 5);
}
/** The blow itself: a crescent off the blade, and the ground alight along the lane. */
function strikes(s: Brood, o: Omen, i: number, a: number): void {
  const t = a - SEVEN.strikes[i];
  if (t <= 0 || t > 1.4) return;
  const { x, z, turn } = laneOf(o, i);
  const at = (d: number): [number, number] => [x + Math.sin(turn) * d, z + Math.cos(turn) * d];
  const left = unit(1 - (t - 0.1) / 0.16);
  const [cx, cz] = at(SEVEN.long * (0.5 + 0.35 * unit(t / 0.2)));
  if (left > 0)
    s.sunFire.slash([cx, groundY(cx, cz) + 6, cz], turn, STYLES[i].cuts[0], 9, 11, left, 1.3, o.seed + i * 5 + 1);
  for (let k = 0; k < 4; k++) {
    const [px, pz] = at(4 + (SEVEN.long - 6) * (k / 3));
    coronaRing(s, px, pz, t - 0.015 * k, { r: 0.7, long: 2.8, yaw: turn, high: 5.5, out: 0.8 }, o.seed + i * 31 + k);
    if (k % 2) stirred(s, px, pz, t, 1.8, 4, i * 31 + k);
  }
  camShake(0.07 * Math.exp(-t * 11));
}
/** Every fire on the field leans over to him and runs into the sword. */
function gathers(s: Brood, o: Omen, a: number): void {
  const b = a - SEVEN.back;
  if (b <= 0 || b > 0.5) return;
  const [hx, hy, hz] = hilt(o);
  for (let i = 0; i < 90; i++) {
    const u = unit((b - 0.2 * dice(i, 1)) / 0.28);
    if (u <= 0 || u >= 1) continue;
    const [r, turn] = [16 * Math.sqrt(dice(i, 2)), dice(i, 3) * TAU];
    const [x0, z0] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const w = u * u;
    const [x, z] = [x0 + (hx - x0) * w, z0 + (hz - z0) * w];
    const y = groundY(x0, z0) + 0.6 + (hy - groundY(x0, z0)) * w + 3 * Math.sin(u * Math.PI);
    const v = 2 * u * 3.5;
    s.corona.gob(x, y, z, (hx - x0) * v, 6, (hz - z0) * v, 0.38 * (0.4 + 0.6 * dice(i, 4)), 0.8);
  }
}
/** Where the cut will lie, on the ground. */
function warns(s: Brood, o: Omen, a: number): void {
  const u = unit((a - SEVEN.back) / 0.3);
  if (u <= 0 || a > SEVEN.cut) return;
  for (const ahead of [-SEVEN.deep, SEVEN.deep]) {
    const [ax, az] = from(o, ahead, -SEVEN.wide * u);
    const [bx, bz] = from(o, ahead, SEVEN.wide * u);
    s.air.beam([ax, groundY(ax, az) + 0.15, az], [bx, groundY(bx, bz) + 0.15, bz], 0.4, CORONA, 5 + ahead, 0.2);
  }
}
export const sevenShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  const on = cut < 0;
  if (a > SEVEN.cut + 1.4) return;
  const [mx, mz] = o.path;
  coronaRing(s, mx, mz, a, { r: 2.2, high: 11, out: 4 }, o.seed);
  dustWall(s, mx, mz, 1.5, 9, a, 26, 1.8, o.seed);
  if (on) [gathers, warns].map((f) => f(s, o, a));
  for (let i = 0; i < SHADES; i++) {
    if (!on && a - cut < SEVEN.strikes[i]) continue;
    strikes(s, o, i, a);
    if (!on) continue;
    darts(s, o, i, a);
    residue(s, o, i, a);
  }
};
/** The cut from the hair to the slam: seconds after it was made. */
function mouth(a: number): RiftLook {
  const { opens, shuts } = SEVEN;
  const drawn = unit(a / 0.06);
  if (a < opens) {
    // the world hangs there, cut through; the two halves creep on
    const slip = 2.6 * (1 - Math.exp(-a * 30)) + 1.5 * a;
    return { drawn, slip, gape: 0, line: 1 + 0.5 * Math.exp(-a * 12), heat: 0, sucks: 0 };
  }
  const t = a - opens;
  const wide = 1 - Math.exp(-t * 13) * Math.cos(t * 15);
  const slam = unit((a - shuts + 0.09) / 0.09) ** 2;
  const gape = SEVEN.gape * wide * (1 + 0.05 * Math.sin(t * 23)) * (1 - slam);
  return {
    drawn,
    slip: 3 * Math.exp(-t * 9),
    sucks: 3 * wide * (1 - slam),
    gape,
    line: Math.exp(-t * 34),
    heat: 0.7 + 1.2 * Math.exp(-t * 6) + slam,
  };
}
/** Stones, fire and dust off the ground, drawn into it. */
function swallows(s: Brood, o: Omen, a: number, high: number): void {
  const b = a - SEVEN.opens;
  const ends = SEVEN.shuts - SEVEN.opens;
  if (b <= 0 || b > ends) return;
  for (let i = 0; i < 120; i++) {
    const u = (b / 0.42 + dice(i, 1)) % 1;
    if (b < u * 0.42) continue;
    const side = i % 2 ? 1 : -1;
    const right = (dice(i, 2) - 0.5) * 1.7 * SEVEN.wide;
    const [x0, z0] = from(o, side * (4 + 13 * dice(i, 3)), right);
    const [x1, z1] = from(o, 0, right * 0.85);
    const w = u ** 2.4;
    const [x, z] = [x0 + (x1 - x0) * w, z0 + (z1 - z0) * w];
    const y = groundY(x0, z0) * (1 - w) + (o.y + high) * w + 1.5 * Math.sin(u * Math.PI);
    const size = (0.35 + 0.9 * dice(i, 4) ** 2) * (1 - 0.6 * w) * unit(u * 6);
    const v = 6 * u;
    if (i % 3 === 0) s.corona.gob(x, y, z, (x1 - x0) * v, 8 * u, (z1 - z0) * v, size * 0.5, 0.75);
    else if (i % 3 === 1)
      s.air.relics.block.put([x, y, z], [Math.sin(b * 9 + i), Math.cos(b * 9 + i), 0.4], i, size * 1.6, size * 1.3, 0);
    else s.dust(x, y, z, 1.3 + size, i, 0.2 + 0.5 * u, [0.16, 0.13, 0.1]);
  }
  camShake(0.035);
}
/** The two halves of the world meet: along the whole line fire and crust are thrown off to both sides. */
function slams(s: Brood, o: Omen, b: number, high: number): void {
  if (b <= 0 || b > 2.4) return;
  for (let k = 0; k < 9; k++) {
    const right = ((k - 4) / 4) * SEVEN.wide * 0.9;
    const late = b - 0.02 * Math.abs(k - 4);
    const [x, z] = from(o, 0, right);
    for (const side of [-1, 1]) {
      const [px, pz] = from(o, side * (3 + 9 * (1 - Math.exp(-Math.max(0, late) * 7))), right);
      coronaRing(s, px, pz, late, { r: 1.1, long: 3, yaw: o.yaw + Math.PI / 2, high: 11, out: 1.5 }, k * 13 + side);
    }
    if (k % 2 === 0) plates(s, x, z, 5, late, 7, 3, o.seed + k * 19);
    if (k % 4 === 0) dustWall(s, x, z, 4, 15, late, 24, 2.8, o.seed + k);
  }
  const flash = 1 - b / 0.22;
  if (flash > 0) {
    const lift = Math.sin(s.rift.tilt) * SEVEN.wide;
    const [ax, az] = from(o, 0, -SEVEN.wide);
    const [bx, bz] = from(o, 0, SEVEN.wide);
    const y = o.y + high;
    s.air.beam([ax, y - lift, az], [bx, y + lift, bz], 5 * flash * flash, CORONA, 9, 1);
  }
  s.hurl(o.x, o.z, 6, b, 26, 22, 1.5, o.seed + 70);
  camShake(0.3 * Math.exp(-b * 4));
}
export const severShow: OmenShow = (s, o, a) => {
  const { high, wide, shuts } = SEVEN;
  const cut = brokeAt(o, a);
  // broken off, it closes without a blow
  const l = mouth(cut < 0 ? a : Math.min(a, a - cut));
  if (cut >= 0) l.gape *= unit(1 - cut / 0.15);
  if (cut < 0 ? a < shuts : cut < 0.15) s.rift.show([o.x, o.y + high, o.z], o.yaw, wide, l, o.seed);
  if (cut >= 0) return;
  swallows(s, o, a, high);
  slams(s, o, a - shuts, high);
};
