// What the halls and power plants do in the fight: the linked fence that burns whoever crosses it, the dome under
// bombardment, and the clock of every building that is running.
import type { Supply } from '../data/sky-lab.ts';
import { DOME } from '../data/sky-war.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { Z, zBoss } from '../zombies/zombies.ts';
import type { Dome } from './shield.ts';
import { alive, chest, girth, note, WAR, wound } from './war.ts';
import type { Plant } from './works.ts';

/** The fence: how high its coils sit, seconds between two shocks, and what one costs. */
export const FENCE = { high: 5.9, tick: 0.28, dmg: 34, reach: 17 } as const;
/** Seconds between stones thrown at the dome, and the seconds each flies. */
const SIEGE_STONES = { every: 0.62, fly: 1.5 } as const;
interface Stone {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  at: number;
  seed: number;
}
export const YARD = {
  works: [] as Plant[],
  supply: 'on' as Supply,
  dome: undefined as Dome | undefined,
  /** The dome has something to stop. */
  bombard: false,
  stones: [] as Stone[],
};
let shock = 0;
let thrown = 0;

/** Pairs of fence posts near enough to hold a line between them. */
export function links(): [Plant, Plant][] {
  const posts = YARD.works.filter((w) => w.m.id === 'P05');
  const out: [Plant, Plant][] = [];
  for (const [k, a] of posts.entries())
    for (const b of posts.slice(k + 1)) {
      const [p, q] = [a.m.root.position, b.m.root.position];
      if (Math.hypot(p.x - q.x, p.z - q.z) < FENCE.reach) out.push([a, b]);
    }
  return out;
}
function fence(dt: number): void {
  shock -= dt * Math.min(1.9, YARD.works.find((w) => w.m.id === 'P05')?.power ?? 0);
  if (shock > 0) return;
  shock = FENCE.tick;
  for (const [a, b] of links()) if (Math.min(a.power, b.power) > 0.3) jolt(a.m.root.position, b.m.root.position);
}
/** Burns everyone on the line from `p` to `q`. */
function jolt(p: Place3, q: Place3): void {
  const [dx, dz] = [q.x - p.x, q.z - p.z];
  const long = dx * dx + dz * dz;
  for (let i = 0; i < Z.n; i++) {
    if (!alive(i)) continue;
    const u = ((Z.x[i] - p.x) * dx + (Z.z[i] - p.z) * dz) / long;
    if (u < 0 || u > 1) continue;
    const [x, z] = [p.x + dx * u, p.z + dz * u];
    if (Math.hypot(Z.x[i] - x, Z.z[i] - z) > girth(i) + 0.55) continue;
    const y = groundY(Z.x[i], Z.z[i]);
    note('shock', Z.x[i], y + chest(i), Z.z[i], 0, 1, [x, y + lineAt(u), z, Z.x[i], y + chest(i), Z.z[i]]);
    if (!zBoss(i)) zStatusAdd(i, 'stun', 0.35);
    wound(Z.id[i], FENCE.dmg);
  }
}
interface Place3 {
  readonly x: number;
  readonly z: number;
}
/** Height of the lowest line `u` 0..1 of the way between two posts. */
export const lineAt = (u: number): number => 1.5 - 0.5 * 4 * u * (1 - u);

function bombard(dt: number): void {
  const { dome, stones } = YARD;
  if (!dome) return;
  if (YARD.bombard) thrown += dt;
  if (thrown > SIEGE_STONES.every) {
    thrown = 0;
    const seed = WAR.serial++;
    const [a, b] = [dice(seed, 91) * 1.7 - 0.85, 0.25 + dice(seed, 92) * 0.8];
    const { x, y, z } = dome.at;
    const to = [
      x + Math.cos(a) * Math.cos(b) * DOME.r,
      y + Math.sin(b) * DOME.r,
      z + Math.sin(a) * Math.cos(b) * DOME.r,
    ] as const;
    stones.push({ from: [x + 30, y + 1.5, z + Math.sin(a) * 22], to, at: WAR.time, seed });
  }
  for (const s of stones) {
    if (WAR.time - s.at < SIEGE_STONES.fly) continue;
    if (dome.up) {
      dome.strike(...s.to);
      note('spark', ...s.to, Math.PI / 2, 1.4);
    }
  }
  YARD.stones = stones.filter((s) => WAR.time - s.at < SIEGE_STONES.fly);
}
/** Where stone `s` is `lag` seconds before now. */
export function stoneAt(s: Stone, lag: number): [number, number, number] {
  const u = Math.max(0, Math.min(1, (WAR.time - lag - s.at) / SIEGE_STONES.fly));
  const at = (k: number) => s.from[k] + (s.to[k] - s.from[k]) * u;
  return [at(0), at(1) + 4 * u * (1 - u) * 7, at(2)];
}
export function yardStep(dt: number): void {
  fence(dt);
  const tower = YARD.works.find((w) => w.m.id === 'P06');
  if (tower) YARD.dome?.step(dt, tower.power);
  bombard(dt);
}
export function clearYard(): void {
  YARD.works.length = 0;
  YARD.stones.length = 0;
  YARD.bombard = false;
  thrown = shock = 0;
}
