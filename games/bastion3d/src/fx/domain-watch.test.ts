// The player learns of a neutral power's domain: ground on the minimap, its name once seen, one message.
import { expect, test } from 'vitest';
import { DOMAIN } from '../data/domains.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { msgLogClear, msgLogSize } from '../hud/state.ts';
import { domainKnown, domainPixels } from '../minimap/minimap-domains.ts';
import { newGame } from '../sim/game.ts';
import { SOL } from '../units/units.ts';
import { DOMAINS } from '../world/domain-ground.ts';
import { CAMP, cellIdx } from '../world/grid.ts';
import { domainWatch } from './domain-watch.ts';

test('the minimap shows the ground at once and the name once seen; the player is told whose it is once', () => {
  newGame(1, 1, { ...DEFAULT_MAP, size: 'large' });
  const [d] = DOMAINS;
  const px = domainPixels();
  const c = cellIdx(d.x, d.z) * 4;
  expect([...px.subarray(c, c + 3)]).toEqual([...DOMAIN[d.id].colour]);
  expect(px[cellIdx(CAMP.x, CAMP.z) * 4 + 3]).toBe(0);
  expect(domainKnown(d)).toBe(false);
  msgLogClear();
  domainWatch();
  expect(msgLogSize()).toBe(0);
  [SOL[0].x, SOL[0].z] = [d.x, d.z];
  domainWatch();
  domainWatch();
  expect(msgLogSize()).toBe(1);
});
