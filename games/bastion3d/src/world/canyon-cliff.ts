// The first Tripo rock face on real canyon terrain. The grid owns collision, ramps, sight, and height.
import { RELIEF } from '../data/map.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { CELL, cellIdx, gBlock, gHeight, gLevel, MAP, N } from './grid.ts';

const FACE = { x: -68.5, z: -28.5, halfCells: 3, depth: 0.92, skirt: 0.12 } as const;

export interface CliffPlacement {
  x: number;
  y: number;
  z: number;
  width: number;
  rise: number;
  depth: number;
}

export function canyonCliffPlacement(): CliffPlacement | null {
  if (
    MAP.size !== 'large' ||
    MAP.relief !== 'ridge' ||
    MAP.water !== 'none' ||
    findMapPreset(MAP)?.id !== 'iron_canyon'
  )
    return null;
  const c = cellIdx(FACE.x, FACE.z);
  const lv = gLevel[c];
  if (lv < 1) return null;
  for (let i = c - FACE.halfCells; i <= c + FACE.halfCells; i++) {
    // Keep the entire mesh between the walkable lip and foot. Never dress a ramp or redirected front.
    if (gBlock[i] !== CELL.cliff || gLevel[i] !== lv || gHeight[i - N] !== gHeight[i] || gLevel[i + N] !== lv - 1)
      return null;
    if (Math.abs(gHeight[i] - gHeight[i + N] - RELIEF.step) > 0.01) return null;
  }
  return {
    x: FACE.x,
    z: FACE.z,
    y: gHeight[c + N] - FACE.skirt,
    width: FACE.halfCells * 2 + 0.85,
    rise: RELIEF.step + FACE.skirt,
    depth: FACE.depth,
  };
}
