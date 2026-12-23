// The second form's common blow: over his own arm goes a claw of light three times its size. It is raised with the arm,
// comes down with it, tears three furrows through crowd and ground, and what it tore bursts a moment later.
import { MAUL } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { type Aura, HANDS, on, way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import type { Emperor } from './emperor.ts';
import { crustPlate } from './slab.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, type Place3, type Show, STARLIGHT } from './tones.ts';
import { PALE, voltArc } from './volt.ts';

/** Metres across the claw at its full size. */
const SPAN = 9.6;
/** Radians above level at which it stands at `t`: back over his shoulder, then down into the ground. */
const swing = (t: number): number =>
  1.5 + 0.5 * way(t, 0.2, MAUL.raised) - 2.12 * way(t, MAUL.raised, MAUL.lands) ** 1.7;
/** Draws it as it stood at `t`; returns its wrist. `side`: 1 right, -1 left. */
function claw(s: Tempest, f: Emperor, t: number, side: number, power: number): Place3 {
  const drag = way(t, MAUL.lands + 0.06, MAUL.out);
  const a = swing(t);
  const down = way(t, MAUL.raised, MAUL.lands);
  // from outside his shoulder in across his front
  const yaw = f.yaw - side * (0.42 - 0.62 * down);
  const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
  const [c, d] = [Math.cos(a), Math.sin(a)];
  const size = SPAN * (0.35 + 0.65 * out3(way(t, 0.12, MAUL.raised) * 1.4));
  const far = MAUL.arm * (0.62 + 0.38 * down) - 2.6 * drag;
  const g = groundY(f.x, f.z);
  const p: Place3 = [f.x + dx * c * far, g + 4.4 * (1 - down) + 1.7 + d * far, f.z + dz * c * far];
  // the fingers hook forward and into the ground
  const hook = a - 0.35 * down;
  const fwd: Place3 = [dx * Math.cos(hook), Math.sin(hook), dz * Math.cos(hook)];
  const up: Place3 = [-dx * Math.sin(hook), Math.cos(hook), -dz * Math.sin(hook)];
  s.relics.claw.pose(p, fwd, up, size, power, side);
  const back = size * 0.42;
  return [p[0] - fwd[0] * back, p[1] - fwd[1] * back, p[2] - fwd[2] * back];
}
/** Where it has just been. */
function trail(s: Tempest, f: Emperor, side: number): void {
  for (let i = 1; i < 6; i++) claw(s, f, Math.min(f.t, MAUL.lands) - i * 0.016, side, 0.5 - 0.085 * i);
}
export const mauling =
  (hand: 0 | 1): Aura =>
  (s, f, b) => {
    const { t } = f;
    if (t > MAUL.out) return;
    const side = hand ? -1 : 1;
    const h = on(b, HANDS[hand]);
    const born = way(t, 0.12, 0.45);
    const gone = way(t, MAUL.lands + 0.12, MAUL.out);
    const hit = t > MAUL.lands ? Math.exp(-(t - MAUL.lands) * 9) : 0;
    const lit = 1 - gone;
    const wrist = claw(s, f, t, side, (0.85 * born + 0.8 * hit) * lit);
    if (t > MAUL.raised && t < MAUL.lands + 0.08) trail(s, f, side);
    s.glow(...h, 2.4 + 2 * born, BLUE, 1.1 * born * lit);
    for (let i = 0; i < 4; i++) voltArc(h, wrist, s.time, 9 + i * 7, 0.9, born * lit, i % 2 ? PALE : undefined);
  };
/** The three furrows, each a line of ground stood on edge that runs out ahead of the claws. Path: which hand. */
export const maul: Show = (s, n, a) => {
  const [side] = n.path;
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const hits = [n.x + dx * MAUL.arm, n.z + dz * MAUL.arm] as const;
  if (a < 0.1) s.glow(hits[0], n.y + 1, hits[1], 7, STARLIGHT, 1.1 * fade(a, 0.09));
  crash(s, hits[0], hits[1], n.seed, a);
  for (let k = -1; k < 2; k++) {
    const turn = n.yaw + k * 0.2 - side * 0.05;
    const [c, d] = [Math.sin(turn), Math.cos(turn)];
    const at = (r: number, up: number): Place3 => [n.x + c * r, groundY(n.x + c * r, n.z + d * r) + up, n.z + d * r];
    const lane = n.seed + (k + 1) * 31;
    furrow3(s, n.size, a, lane, (r) => at(r, 0), [c, d]);
  }
  s.fire.stand(hits[0], hits[1], n.yaw);
  throwRock(s.fire, 0, 0, a, 26, 0.6, 12, n.seed, 0);
  throwSparks(s.fire, 0, 0, a, 22, 13, n.seed);
};
/** The weight of it: the ground jumps round the claw at once, slabs on edge and a wave of dust shoved low outwards. */
function crash(s: Tempest, x: number, z: number, seed: number, a: number): void {
  if (a < 0.08) s.fire.field.ring(x, z, 0, 3.6, 1, 0, 1, 1);
  s.surge.curtain({
    x,
    z,
    yaw: 0,
    run: 0,
    seed,
    rx: 3,
    rz: 3,
    high: 3.6,
    out: 2.6,
    age: a,
    rise: 0.09,
    hang: 0.08,
    fall: 0.3,
  });
  for (let i = 0; i < 11; i++) {
    const j = seed + 400 + i;
    const turn = (i / 11) * Math.PI * 2 + dice(j, 1) * 0.4;
    const [c, d] = [Math.sin(turn), Math.cos(turn)];
    const r = 3.6 + dice(j, 2);
    crustPlate(s, x + c * r, z + d * r, turn, a, 2.6 + 1.6 * dice(j, 3), j, 0.42);
    const far = 3.4 + 7 * out3(a * 1.7);
    s.dust(x + c * far, groundY(x, z) + 0.7 + a, z + d * far, 2.2 + a * 3.4, j, 0.04 + a * 0.85);
  }
}
function furrow3(
  s: Tempest,
  long: number,
  a: number,
  lane: number,
  at: (r: number) => Place3,
  [c, d]: readonly [number, number],
): void {
  const N = 9;
  for (let i = 0; i < N; i++) {
    const v = i / (N - 1);
    const j = lane + i;
    const [x, y, z] = at(4 + (long - 4) * v);
    // it opens outwards from where the claws went in
    const t = a - 0.16 * v;
    if (t < 0) continue;
    if (t < 0.1) s.fire.field.ring(x, z, 0, 1.2, 1, 0, 1, 1);
    const flank = i % 2 ? 1 : -1;
    const size = (1.5 + 1.5 * dice(j, 1)) * (1 - 0.45 * v);
    crustPlate(
      s,
      x + d * flank * 0.9,
      z - c * flank * 0.9,
      Math.atan2(-c * flank, d * flank) + dice(j, 2) - 0.5,
      t,
      size,
      j,
      0.3 + 0.2 * dice(j, 3),
    );
    s.dust(x, y + 0.6 + t * 1.6, z, 1.7 + t * 2.8, j, 0.08 + t * 0.7);
    if (i % 2 === 0) torn(s, x, z, a - 0.42 - 0.09 * v, Math.atan2(c, d), j, 1 - 0.4 * v);
  }
}
/** A length of furrow bursting: a low ragged wall of blue melt along it, and light under it. */
function torn(s: Tempest, x: number, z: number, b: number, yaw: number, seed: number, k: number): void {
  if (b < 0 || b > 0.8) return;
  const wall = { x, z, yaw, run: 0, seed, rise: 0.1, hang: 0.12, fall: 0.38 };
  s.surge.curtain({ ...wall, rx: 0.7 * k, rz: 1.9 * k, high: 4.6 * k, out: 1.7 * k, age: b });
  if (b < 0.25) s.glow(x, groundY(x, z) + 1, z, 5 * k, BLUE, 1.1 * fade(b, 0.2));
}
