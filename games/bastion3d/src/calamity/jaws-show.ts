// The great one: her head goes into the ground, five seams run together under the crowd, the ground stands up as five
// jaws round a throat, holds its breath, and snaps shut. What it swallowed runs back to her under the turf.
import { JAWS } from '../data/calamity-matriarch.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import { ARENA, type Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { snapped, swallowed } from './jaws-shut.ts';
import { PETALS, type Petals } from './petals.ts';

const clip = (u: number) => Math.min(1, Math.max(0, u));
const way = (t: number, a: number, b: number) => clip((t - a) / (b - a));
const soft = (u: number) => u * u * (3 - 2 * u);
const OPEN = { lift: 1.72, bend: 0.38, long: 1.16 };
const SHUT = { lift: 1.44, bend: -1.44, long: 1.44 };

/** How petal k is folded `a` seconds after her head went in. */
function fold(p: Petals, k: number, a: number, limp: number): void {
  const f = p.folds[k];
  const late = 0.09 * dice(k, 3) + 0.03 * k;
  const u = way(a, JAWS.opens + late, JAWS.open + late);
  // it breaks loose slowly, swings up, and overshoots a little under its own weight
  const up = u < 1 ? u ** 2.1 * (1 + 0.55 * Math.sin(Math.PI * u) * u) : 1;
  const strain = way(a, JAWS.open, JAWS.still);
  const shiver = strain * (a < JAWS.still ? 1 : 0) * 0.018 * Math.sin(a * 47 + k * 2);
  const wide = OPEN.lift + 0.2 * soft(strain) + shiver;
  f.lift = wide * up;
  f.bend = OPEN.bend * up;
  f.long = 1 + (OPEN.long - 1) * up;
  const snap = way(a, JAWS.bite - 0.1, JAWS.bite) ** 2.4;
  if (snap > 0) {
    let [lift, bend, long] = [SHUT.lift, SHUT.bend, SHUT.long];
    for (const c of JAWS.chews) {
      const squeeze = Math.sin(Math.PI * way(a, c - 0.13, c + 0.16));
      lift -= 0.2 * squeeze;
      bend += 0.1 * squeeze;
      long -= 0.1 * squeeze;
    }
    const jolt = 0.07 * Math.exp(-(a - JAWS.bite) * 9) * Math.sin((a - JAWS.bite) * 60);
    f.lift += (lift + jolt - f.lift) * snap;
    f.bend += (bend - f.bend) * snap;
    f.long += (long - f.long) * snap;
  }
  const down = Math.max(limp, way(a, JAWS.falls + late, JAWS.falls + 0.75 + late) ** 2);
  f.lift *= 1 - down;
  f.bend *= 1 - down;
  f.long += (1 - f.long) * down;
}
/** Teeth of her kind along both edges, and one long one at the tip; plates of the crust still ride on the backs. */
export function dress(s: Brood, grown: number, crust = 1): void {
  const { petals } = s;
  for (let k = 0; k < PETALS; k++) {
    for (let i = 0; i < 14; i++) {
      const u = i % 2 ? 0.9 : -0.9;
      const v = 0.16 + (i >> 1) * 0.115;
      const { p, back, side, tip } = petals.spot(k, u, v, true);
      const lean = 0.5 * Math.sign(u);
      const dir = [0, 1, 2].map((n) => -back[n] + side[n] * lean + tip[n] * 0.35);
      const l = Math.hypot(...dir);
      const long = petals.r * (0.34 - 0.015 * i) * (0.8 + 0.4 * dice(i + k * 20, 6)) * grown;
      s.air.relics.fang.put(
        [0, 1, 2].map((n) => p[n] + (dir[n] / l) * long * 0.38),
        dir,
        i + k,
        long,
        long * 0.8,
        0,
      );
    }
    for (let i = 0; i < 9; i++) {
      const j = k * 17 + i;
      const v = 0.06 + 0.095 * i;
      const { p, back, tip } = petals.spot(k, (((i * 2) % 3) - 1) * 0.55 + (dice(j, 1) - 0.5) * 0.3, v, false);
      const size = petals.r * (0.36 - 0.022 * i) * (0.6 + 0.6 * dice(j, 2)) * crust;
      // broken scales of rock, sunk at the root and standing off at the tip
      const tilt = 0.35 + 0.5 * dice(j, 3);
      const face = [0, 1, 2].map((n) => back[n] - tip[n] * tilt);
      const run = [0, 1, 2].map((n) => tip[n] + back[n] * tilt);
      s.air.relics.slab.pose([p[0] - back[0] * 0.1, p[1] - back[1] * 0.1, p[2] - back[2] * 0.1], face, run, size, 0);
    }
  }
}
/** The seam runs from her buried head to where the ground will open. */
function approach(s: Brood, o: Omen, a: number): void {
  const [hx, hz] = o.path;
  const whole = Math.hypot(o.x - hx, o.z - hz);
  const d = Math.max(1, whole - o.size);
  const many = Math.max(4, Math.round(d / 1.1));
  const across = Math.atan2(-(o.x - hx), o.z - hz);
  for (let i = 0; i < many; i++) {
    const u = (((i + 0.5) / many) * d) / whole;
    const b = a - u * JAWS.opens * 0.8;
    const side = i % 2 ? 1 : -1;
    const [x, z] = [
      hx + (o.x - hx) * u + Math.cos(across) * side * 0.6,
      hz + (o.z - hz) * u + Math.sin(across) * side * 0.6,
    ];
    crustPlate(s.air, x, z, across + (side < 0 ? Math.PI : 0), b, 1.5 + dice(o.seed + i, 1), o.seed + i, 0.5, 0);
    if (b > 0 && b < 1) s.air.dust(x, groundY(x, z) + 0.5 + b, z, 1.2 + b * 2.2, o.seed + i, 0.06 + b * 0.85, CLOD);
  }
}
/** Earth pours off the rising petals and is drawn down between them. */
function rising(s: Brood, o: Omen, a: number): void {
  if (a < JAWS.opens || a > JAWS.bite) return;
  for (let i = 0; i < 40; i++) {
    const j = o.seed + i;
    const u = (a * (1.1 + 0.5 * dice(j, 1)) + dice(j, 2)) % 1;
    const k = i % PETALS;
    const at = s.petals.spot(k, (dice(j, 3) - 0.5) * 1.6, 0.25 + 0.7 * dice(j, 4), i % 2 === 0).p;
    s.air.dust(at[0], at[1] - u * u * 3.4, at[2], 1.3 + u * 2, j, 0.1 + u * 0.8, CLOD);
  }
  const pull = way(a, JAWS.open - 0.2, JAWS.still);
  if (pull <= 0 || a > JAWS.still) return;
  for (let i = 0; i < 34; i++) {
    const j = o.seed + i * 3;
    const u = (a * 1.7 + dice(j, 5)) % 1;
    const r = o.size * (2.1 - 1.9 * u * u);
    const turn = dice(j, 6) * 6.283 + u * 1.4;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    s.air.dust(x, o.y + 0.4 + 2.2 * Math.sin(Math.PI * u) * dice(j, 7), z, 2.4 - u * 1.4, j, 0.14 + u * 0.55, CLOD);
  }
}
/** Metres a man at `r` from the middle has sunk into the throat. */
export function sunkBy(o: Omen, r: number, now: number): number {
  const a = now - o.at;
  if (o.cut !== undefined || r > o.size || a > JAWS.bite + 0.05) return 0;
  return 1.05 * soft(way(a, JAWS.opens + 0.15, JAWS.still)) * (1 - 0.5 * (r / o.size) ** 2);
}
export function drawJaws(s: Brood, o: Omen, now: number): void {
  const a = now - o.at;
  if (a <= 0 || a > JAWS.heals) return;
  // broken off, the petals fall back without a bite
  const broken = o.cut === undefined ? 0 : now - o.cut;
  const at = broken > 0 && o.cut !== undefined ? Math.min(a, o.cut - o.at) : a;
  const limp = soft(way(broken, 0, 0.55));
  const { petals } = s;
  Object.assign(petals, { x: o.x, y: o.y, z: o.z, r: o.size, yaw: o.yaw });
  for (let k = 0; k < PETALS; k++) fold(petals, k, at, limp);
  const gone = Math.max(way(a, JAWS.falls + 1.1, JAWS.falls + 2.2), way(broken, 0.7, 1.5));
  if (a > JAWS.opens && gone < 1) {
    petals.y = o.y + 0.1 - 0.7 * gone;
    petals.glow.value = 0.35 + 0.5 * way(at, JAWS.open, JAWS.still);
    petals.shape();
    petals.mesh.visible = true;
    dress(s, way(at, JAWS.opens + 0.12, JAWS.open) * (1 - way(at, JAWS.falls + 0.1, JAWS.falls + 0.6)));
  }
  s.throat(o.x, o.z, o.size, o.yaw);
  const shut = at > JAWS.bite + 0.1;
  const open = shut ? 0 : soft(way(at, JAWS.opens + 0.05, JAWS.open - 0.1)) * (1 - limp);
  s.pitLife.value.set(
    open,
    way(at, 0.12, JAWS.opens + 0.05),
    1 - way(a, JAWS.heals - 1.6, JAWS.heals),
    0.5 + way(at, JAWS.open, JAWS.still),
  );
  s.pitBeat.value.set(1 + 7 * open, way(at, JAWS.still - 0.4, JAWS.still), 0, 0);
  approach(s, o, a);
  if (broken > 0) return;
  camShake(0.012 * way(a, JAWS.opens, JAWS.still) * (a < JAWS.still ? 1 : 0));
  rising(s, o, a);
  snapped(s, o, a);
  swallowed(s, o, a);
}
export const openJaws = (): Omen[] =>
  ARENA.omens.filter((o) => o.kind === 'jaws' && ARENA.time - o.at < JAWS.bite + 0.1);
