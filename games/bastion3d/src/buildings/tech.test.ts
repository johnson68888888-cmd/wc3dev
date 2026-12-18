// Tech requirements: a missing building blocks build / train / upgrade with its name; finishing it unblocks.

import { expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { UDEF } from '../data/units.ts';
import { UPG } from '../data/upgrades.ts';
import { completeStudy, findSpot, freshGame, runSim } from '../dev/test-fixtures.ts';
import { needLine } from '../hud/describe.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { wallet } from '../sim/game-state.ts';
import { bDestroy, placeBuilding } from './buildings.ts';
import { type Gated, reqMissing } from './tech.ts';

const need = (k: keyof typeof BDEF): string => `needBld:${BDEF[k].name}`;

test('reqMissing: empty without requires, names the first missing building otherwise', () => {
  freshGame();
  expect(reqMissing(HUMAN, BDEF.house)).toBe('');
  expect(reqMissing(HUMAN, BDEF.ballista)).toBe(need('barracks'));
  expect(reqMissing(HUMAN, { ...BDEF.house, requires: ['barracks', 'altar'] })).toBe(need('barracks'));
});

test('every requires entry names a building', () => {
  const defs: Gated[] = [...Object.values(BDEF), ...Object.values(UDEF), ...Object.values(UPG).flat()];
  for (const d of defs) for (const k of d.requires ?? []) expect(Object.keys(BDEF)).toContain(k);
});

test('build: a missing requirement blocks the command until the building is finished', () => {
  freshGame();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 9999;
  const at = findSpot('ballista');
  expect(command({ t: 'build', key: 'ballista', x: at[0], z: at[1] })).toBe(need('barracks'));
  const br = placeBuilding('barracks', ...findSpot('barracks'));
  expect(command({ t: 'build', key: 'ballista', x: at[0], z: at[1] })).toBe(need('barracks'));
  expect(runSim(BDEF.barracks.bt + 1, () => br.done)).toBe(true);
  const at2 = findSpot('ballista');
  expect(command({ t: 'build', key: 'ballista', x: at2[0], z: at2[1] })).toBe('');
  bDestroy(br);
  expect(reqMissing(HUMAN, BDEF.ballista)).toBe(need('barracks'));
});

test('train: a unit whose requirement is missing is refused, then trains', () => {
  freshGame();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 9999;
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(UDEF.sniper.requires).toEqual(['tower']);
  expect(command({ t: 'train', id: br.id, unit: 'sniper' })).toBe(need('tower'));
  expect(br.queue.length).toBe(0);
  expect(command({ t: 'train', id: br.id, unit: 'ranger' })).toBe('');
  placeBuilding('tower', ...findSpot('tower'), true);
  expect(command({ t: 'train', id: br.id, unit: 'sniper' })).toBe('');
});

test('upgrade: a level whose requirement is missing is refused, then upgrades', () => {
  freshGame();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 9999;
  const tw = placeBuilding('tower', ...findSpot('tower'), true);
  expect(command({ t: 'upgrade', id: tw.id })).toBe('');
  completeStudy('tower');
  expect(UPG.tower?.[1].requires).toEqual(['barracks']);
  expect(command({ t: 'upgrade', id: tw.id })).toBe(need('barracks'));
  expect(tw.lv).toBe(2);
  placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(command({ t: 'upgrade', id: tw.id })).toBe('');
  completeStudy('tower');
  expect(tw.lv).toBe(3);
});

test('describe: the red requires line shows while missing and disappears once met', () => {
  freshGame();
  expect(needLine(BDEF.ballista)).toBe(`需要${BDEF.barracks.name}`);
  expect(needLine(UDEF.sniper)).toBe(`需要${BDEF.tower.name}`);
  expect(needLine(BDEF.house)).toBe('');
  placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(needLine(BDEF.ballista)).toBe('');
});
