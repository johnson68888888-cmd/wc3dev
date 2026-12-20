// Shared by the spawn-path tests (split by map size so the sizes run side by side): the map specs of one size, and
// what the first wave's spawn cells look like on one spec.
import { DEFAULT_MAP, MAP_CHOICES, type MapSize, type MapSpec } from '../data/map.ts';
import { command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { fDist, fNext } from '../world/flow.ts';
import { CELL, gBlock, gWide } from '../world/grid.ts';

export const WATERS = Object.keys(MAP_CHOICES.water.options) as MapSpec['water'][];
export const RELIEFS = Object.keys(MAP_CHOICES.relief.options) as MapSpec['relief'][];
const SEEDS = [1, 2, 3, 4, 5, 6];
/** The map sizes each spawn-path test file takes (spawn-paths.test.ts checks that together they are every size). */
export const SIZES_BY_FILE = {
  'spawn-paths': ['small', 'medium', 'large'],
  'spawn-paths-huge': ['huge'],
  'spawn-paths-giant': ['giant'],
  'spawn-paths-extra': ['vast', 'epic'],
} as const satisfies Record<string, readonly MapSize[]>;

/** Every water × relief × seed spec of the given map sizes. */
export function specsOf(sizes: readonly MapSize[]): MapSpec[] {
  return sizes.flatMap((size) =>
    WATERS.flatMap((water) =>
      RELIEFS.flatMap((relief) => SEEDS.map((seed) => ({ ...DEFAULT_MAP, seed, size, water, relief }))),
    ),
  );
}

/** Starts a game on m and its first wave: G.sideCells holds the spawn cells. */
export function firstWave(m: MapSpec): void {
  newGame(1, 3, m);
  command({ t: 'callWave' });
  simStep(1 / SIM_HZ);
  EV.clear();
}

/** Spawn routes merge near the camp. Classify each shared suffix once, including cycles as invalid routes. */
function isWideRoute(start: number, marks: Uint8Array): boolean {
  let at = start;
  while (at >= 0 && at < marks.length && fDist[at] > 0 && marks[at] === 0) {
    if (!gWide[at] && gBlock[at] !== CELL.building) {
      marks[at] = 3;
      break;
    }
    marks[at] = 1;
    at = fNext[at];
  }
  const wide = at >= 0 && at < marks.length && (marks[at] === 2 || fDist[at] === 0);
  for (let c = start; marks[c] === 1; c = fNext[c]) marks[c] = wide ? 2 : 3;
  return wide;
}

/** The first wave on spec: how many sides spawn, how many of them have no cells, and every spawn cell whose route to
 *  the camp leaves the wide passages (a sound map: 4 sides, 0 empty, none narrow). */
export function spawnRoutes(spec: MapSpec): { sides: number; empty: number; narrow: number[] } {
  firstWave(spec);
  const narrow: number[] = [];
  const marks = new Uint8Array(fDist.length);
  for (const cells of G.sideCells) for (const c of cells) if (!isWideRoute(c, marks)) narrow.push(c);
  return { sides: G.sideCells.length, empty: G.sideCells.filter((cells) => !cells.length).length, narrow };
}
