// How far a world sound carries: trees, cliffs and buildings between it and the listener, and the weather, cut its
// range (view / audio only; pure, reads the grid).
import { SOUND_BLOCK, SOUND_WEATHER } from '../data/sound-block.ts';
import { cellIdx, gBlock, MAP } from '../world/grid.ts';

const { samples, floor, cost } = SOUND_BLOCK;

/** Range multiplier (0..1] for a sound at (x, z) heard at (tx, tz): ground between ×, floored, times the weather. */
export function soundReach(x: number, z: number, tx: number, tz: number): number {
  const weather = SOUND_WEATHER[MAP.weather];
  const from = cellIdx(x, z);
  const to = cellIdx(tx, tz);
  if (from === to) return weather;
  let left = 1;
  for (let i = 1; i < samples; i++) {
    const t = i / samples;
    const c = cellIdx(x + (tx - x) * t, z + (tz - z) * t);
    if (c < 0 || c === from || c === to) continue;
    left -= cost[gBlock[c]] ?? 0;
  }
  return Math.max(left, floor) * weather;
}
