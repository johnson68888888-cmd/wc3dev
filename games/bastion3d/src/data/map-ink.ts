// Shared colours for the launcher's legend, terrain previews and the minimap base.
import type { MapSpec } from './map.ts';

const temperate = {
  tree: [28, 76, 52],
  open: [132, 111, 78],
  water: [38, 108, 151],
  cliff: [172, 163, 145],
  road: [215, 169, 102],
} as const;
const snow = { ...temperate, tree: [47, 83, 79], open: [149, 162, 177], cliff: [95, 98, 120] } as const;

export const mapInk = (biome: MapSpec['biome']): typeof temperate | typeof snow =>
  biome === 'snow' ? snow : temperate;
export const LEVEL_LIGHT = 0.18;
