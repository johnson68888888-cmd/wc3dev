// Sound reads the same map, scenario overrides and gust direction as the renderer.
import type { MapSpec } from '../data/map.ts';
import { SOUNDSCAPE as MIX, REPLY } from '../data/soundscape.ts';
import { WX } from '../scenario/scn-state.ts';
import { G } from '../sim/game-state.ts';
import { windOf } from '../weather/wind-sim.ts';
import { CELL, gBlock, HALF, MAP, N } from '../world/grid.ts';
import { explored } from '../world/vision.ts';

// A second skirmish across the screen must not restore the birds at the first one.
const fights = Array.from({ length: MIX.fights }, () => ({ at: Number.NEGATIVE_INFINITY, x: 0, z: 0 }));

export function noteCombat(x: number, z: number): void {
  let spot = fights[0];
  for (const f of fights) {
    if ((f.x - x) ** 2 + (f.z - z) ** 2 <= MIX.cluster ** 2) {
      spot = f;
      break;
    }
    if (f.at < spot.at) spot = f;
  }
  spot.at = G.time;
  spot.x = x;
  spot.z = z;
}

export function forgetCombat(): void {
  for (const f of fights) f.at = Number.NEGATIVE_INFINITY;
}

export function fightingNearby(x: number, z: number): boolean {
  for (const f of fights) {
    const elapsed = G.time - f.at;
    if (elapsed >= 0 && elapsed < MIX.clash && (f.x - x) ** 2 + (f.z - z) ** 2 < MIX.townReach ** 2) return true;
  }
  return false;
}

export function sky(): MapSpec['weather'] {
  if (G.scn.wx === WX.blizzard) return 'snow';
  if (G.scn.wx === WX.storm) return 'rain';
  return MAP.weather;
}

export function snowCover(): boolean {
  return MAP.biome === 'snow' || G.snow >= MIX.snowDepth;
}

/** Compare directions on the circle, including a turn through zero radians. */
export function windTurned(): boolean {
  if (G.time < REPLY.windSeconds) return false;
  const old = windOf(MAP.seed, MAP.weather, G.time - REPLY.windSeconds).dir;
  const now = windOf(MAP.seed, MAP.weather, G.time).dir;
  return Math.cos(now - old) <= Math.cos(REPLY.turn);
}

interface Terrain {
  water: number;
  trees: number;
}
const result = { water: 0, trees: 0 };

/** Shared result, read before calling again. Visit each cell so narrow streams stay audible. */
export function terrain(x: number, z: number, reach: number): Terrain {
  let trees = 0;
  let water = reach ** 2;
  const endX = Math.min(N - 1, Math.floor(x + HALF + reach));
  const endZ = Math.min(N - 1, Math.floor(z + HALF + reach));
  const first = Math.max(0, Math.floor(x + HALF - reach));
  for (let j = Math.max(0, Math.floor(z + HALF - reach)); j <= endZ; j++) {
    for (let i = first; i <= endX; i++) {
      const cell = gBlock[j * N + i];
      if (cell !== CELL.water && cell !== CELL.tree) continue;
      const cx = i + 0.5 - HALF;
      const cz = j + 0.5 - HALF;
      const d2 = (cx - x) ** 2 + (cz - z) ** 2;
      if (d2 >= reach ** 2 || !explored(cx, cz)) continue;
      if (cell === CELL.water) water = Math.min(water, d2);
      else trees += 1 - d2 / reach ** 2;
    }
  }
  result.trees = Math.min(1, trees / MIX.trees);
  result.water = 1 - Math.sqrt(water) / reach;
  return result;
}
