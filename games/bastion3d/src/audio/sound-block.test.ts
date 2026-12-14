// Vitest: soundReach — open ground 1, a wall between cuts the range, the floor holds, weather cuts it, listener's own
// cell.
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { SOUND_BLOCK, SOUND_WEATHER } from '../data/sound-block.ts';
import { allocGrid, CELL, cellIdx, gBlock, HALF, MAP } from '../world/grid.ts';
import { soundReach } from './sound-block.ts';

const open = { ...DEFAULT_MAP, weather: 'clear' } as const;

function wall(kind: number, x0: number, x1: number): void {
  for (let x = x0; x <= x1; x++) for (let z = -HALF + 1; z < HALF - 1; z++) gBlock[cellIdx(x + 0.5, z + 0.5)] = kind;
}

beforeEach(() => allocGrid(open));

describe('soundReach', () => {
  it('open ground carries fully', () => {
    expect(soundReach(-30, 0, 30, 0)).toBe(1);
  });

  it('trees between cut the range, a thicker band cuts more', () => {
    wall(CELL.tree, -2, 2);
    const thin = soundReach(-30, 0, 30, 0);
    expect(thin).toBeLessThan(1);
    wall(CELL.tree, -10, 10);
    expect(soundReach(-30, 0, 30, 0)).toBeLessThan(thin);
  });

  it('cliffs cost more than trees; the floor holds', () => {
    wall(CELL.tree, -2, 2);
    const trees = soundReach(-30, 0, 30, 0);
    wall(CELL.cliff, -2, 2);
    expect(soundReach(-30, 0, 30, 0)).toBeLessThan(trees);
    wall(CELL.cliff, -HALF + 1, HALF - 2);
    expect(soundReach(2 - HALF, 0, HALF - 2, 0)).toBeCloseTo(SOUND_BLOCK.floor);
  });

  it('rain is quieter than clear on the same ground', () => {
    const clear = soundReach(-30, 0, 30, 0);
    Object.assign(MAP, { weather: 'rain' });
    expect(soundReach(-30, 0, 30, 0)).toBeLessThan(clear);
    expect(soundReach(-30, 0, 30, 0)).toBeCloseTo(SOUND_WEATHER.rain);
  });

  it('same cell as the listener: weather factor only, even on a tree', () => {
    gBlock[cellIdx(0.5, 0.5)] = CELL.tree;
    Object.assign(MAP, { weather: 'snow' });
    expect(soundReach(0.2, 0.3, 0.7, 0.6)).toBe(SOUND_WEATHER.snow);
  });
});
