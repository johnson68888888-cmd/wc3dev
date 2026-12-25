// A new game on a map whose trees were felled gets exactly the map that generating it anew gives.
import { expect, test } from 'vitest';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { stateHash } from '../save/state-hash.ts';
import { newGame, useMap } from '../sim/game.ts';
import { fellTree, gBlock, gHeight, gLevel, gWide, LAYOUT, TREE_FELLS, trees } from './grid.ts';
import { gCorner, RELIEF_SPAN } from './heights.ts';
import { genMap } from './map-gen.ts';

const HILLS: MapSpec = { ...DEFAULT_MAP, size: 'small', relief: 'highland', water: 'lakes', seed: 77 };
const picture = () =>
  structuredClone({ gBlock, gHeight, gLevel, gWide, gCorner, RELIEF_SPAN, trees, felled: TREE_FELLS.felled });

test('the restored map equals a generated one', () => {
  genMap(HILLS);
  const fresh = picture();
  for (const t of trees.slice(0, 40)) fellTree(t.c, 0, false, true);
  gHeight.fill(9);
  const { mapVer } = LAYOUT;
  useMap(HILLS);
  expect(picture()).toEqual(fresh);
  expect(LAYOUT.mapVer).toBe(mapVer + 1);
});

test('a second game on it starts in the same state', () => {
  newGame(1, 5, HILLS);
  const first = stateHash();
  for (const t of trees.slice(0, 25)) fellTree(t.c);
  newGame(1, 5, HILLS);
  expect(stateHash()).toBe(first);
});
