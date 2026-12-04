// Template systems, run in order every step while a round is on: move, collect, spawn, clock.
import { clamp, rearm } from '@wc3dev/core';
import { GAME } from './data/game.ts';
import { EV } from './events.ts';
import type { World } from './world.ts';

export type System = (w: World, dt: number) => void;

export function move(w: World, dt: number): void {
  w.px = w.x;
  w.pz = w.z;
  const dx = w.tx - w.x;
  const dz = w.tz - w.z;
  const d = Math.hypot(dx, dz);
  const s = Math.min(d, GAME.speed * dt);
  if (d < 1e-6) return;
  w.x += (dx / d) * s;
  w.z += (dz / d) * s;
}

export function collect(w: World): void {
  const { coins } = w;
  const { x, z } = coins.cols;
  const r2 = GAME.reach * GAME.reach;
  for (let i = 0; i < coins.end; i++) {
    if (!coins.alive[i]) continue;
    const cx = x[i] as number;
    const cz = z[i] as number;
    if ((cx - w.x) ** 2 + (cz - w.z) ** 2 > r2) continue;
    coins.free(i);
    w.score += GAME.coinScore;
    w.events.emit(EV.pickup, cx, 0, cz, w.score, i);
  }
}

/** A coin at a random spot of the arena (none when the field is full). */
export function spawnCoin(w: World): void {
  if (w.coins.count >= GAME.coinsMax) return;
  const a = GAME.arena - 1;
  const cx = (w.rng() * 2 - 1) * a;
  const cz = (w.rng() * 2 - 1) * a;
  const i = w.coins.alloc();
  w.coins.cols.x[i] = cx;
  w.coins.cols.z[i] = cz;
  w.events.emit(EV.spawn, cx, 0, cz, 0, i);
}

export function spawn(w: World, dt: number): void {
  w.spawnCd -= dt;
  if (w.spawnCd > 0) return;
  w.spawnCd = rearm(w.spawnCd, GAME.spawnEvery, dt);
  spawnCoin(w);
}

export function clock(w: World, dt: number): void {
  w.time = Math.max(0, w.time - dt);
  if (w.time > 0) return;
  w.phase = 'over';
  w.events.emit(EV.over, 0, 0, 0, w.score);
}

/** Clamps a point into the walkable arena. */
export const inArena = (v: number): number => clamp(v, -GAME.arena, GAME.arena);

export const SYSTEMS: readonly System[] = [move, collect, spawn, clock];
