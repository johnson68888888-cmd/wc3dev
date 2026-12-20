// The first Tripo rock face on real canyon terrain. The grid owns collision, ramps, sight, and height.
import { RELIEF } from '../data/map.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { CELL, cellIdx, gBlock, gHeight, gLevel, MAP, N } from './grid.ts';
import { groundY } from './heights.ts';

const FACE = { x: -68.5, z: -28.5, halfCells: 3, depth: 0.92, skirt: 0.12 } as const;

export interface CliffPlacement {
  x: number;
  y: number;
  z: number;
  width: number;
  rise: number;
  depth: number;
  /** Slope contact offsets sampled west to east, relative to the center of the cliff strip. */
  profile: readonly CliffContact[];
}

export interface CliffContact {
  foot: number;
  lip: number;
}

/** Finds where a generated terrain column first crosses a height, from the plateau toward the foot. */
function contact(x: number, height: number): number {
  let lo = -1.5;
  let hi = 1.5;
  for (let i = 0; i < 10; i++) {
    const z = (lo + hi) * 0.5;
    if (groundY(x, FACE.z + z) >= height) lo = z;
    else hi = z;
  }
  return (lo + hi) * 0.5;
}

function cliffProfile(width: number, low: number, high: number): CliffContact[] | null {
  const n = Math.ceil(width * 4) + 1;
  const result: CliffContact[] = [];
  for (let i = 0; i < n; i++) {
    const x = FACE.x + width * (i / (n - 1) - 0.5);
    if (groundY(x, FACE.z - 1.5) < high - 0.02 || groundY(x, FACE.z + 1.5) > low + 0.02) return null;
    result.push({ lip: contact(x, high - 0.02), foot: contact(x, low + 0.02) });
  }
  return result;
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
  const width = FACE.halfCells * 2 + 0.85;
  const low = gHeight[c + N];
  const profile = cliffProfile(width, low, gHeight[c]);
  if (!profile) return null;
  return {
    profile,
    x: FACE.x,
    z: FACE.z,
    y: low - FACE.skirt,
    width,
    rise: RELIEF.step + FACE.skirt,
    depth: FACE.depth,
  };
}
