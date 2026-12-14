// World sound damping on the way to the listener (sound-block.ts): what the ground between blocks, weather factors.
import { CELL } from '../world/grid.ts';
import type { MapSpec } from './map.ts';

/** `samples` points along the segment source -> look-at (ends excluded); each one in a tree / building / cliff cell
 *  costs `cost` of the range (cell kind -> share); the blocked factor never drops below `floor`. */
export const SOUND_BLOCK = {
  samples: 16,
  floor: 0.3,
  cost: { [CELL.tree]: 0.05, [CELL.building]: 0.08, [CELL.cliff]: 0.12 } as Readonly<Record<number, number>>,
} as const;

/** Range × per MAP.weather: rain hisses over everything, snow muffles, fog dulls a little. */
export const SOUND_WEATHER = { clear: 1, rain: 0.7, snow: 0.8, fog: 0.9 } as const satisfies Record<
  MapSpec['weather'],
  number
>;
