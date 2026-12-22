// Camera places of the lab page 沉没王庭.
import type { CourtId } from '../../data/tide.ts';
import { SHORE } from './shore-fixture.ts';

/** Where the camera looks for her moves (x, z, height, distance): the leviathan needs the whole lane. */
export const QUEEN = [SHORE.x + 7.5, SHORE.z, 2.6, 28] as const;
export const WHOLE_LANE = [SHORE.x + 14, SHORE.z, 3, 36] as const;
export const HEIGHTS: Partial<Record<CourtId, number>> = { QE: 14.5 };
