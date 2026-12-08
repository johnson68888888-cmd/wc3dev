// @vitest-environment happy-dom
// Soldier status row: status icons of a soldier: morale, cold, fatigue, wounds, smoke.
import { beforeEach, expect, test } from 'vitest';
import { BLD } from '../buildings.ts';
import { FATIGUE } from '../data/fatigue.ts';
import { MORALE } from '../data/morale.ts';
import { WOUNDED } from '../data/wounded.ts';
import { ZTYPE } from '../data/zombies.ts';
import { G } from '../game-state.ts';
import { cellIdx, gFire } from '../grid.ts';
import { gSmoke } from '../smoke.ts';
import { freshGame } from '../test-fixtures.ts';
import { uSpawn } from '../units.ts';
import { zIndex, zSpawn } from '../zombies.ts';
import { soldierStatus } from './status-row.tsx';

beforeEach(() => freshGame(true));

const keys = (s: ReturnType<typeof uSpawn>): string[] => soldierStatus(s).map((x) => x.k);

test('a ranger outnumbered by awake zombies shows the morale status', () => {
  const r = uSpawn('ranger', 0, 0);
  expect(keys(r)).not.toContain('shaken');
  for (let k = 0; k < MORALE.minZombies; k++) zSpawn(ZTYPE.fat, 0.5 * k, 1, true);
  zIndex();
  expect(keys(r)).toContain('shaken');
});

test('a soldier shows the cold status on a snow night away from fire, not by day', () => {
  for (const b of BLD) b.alive = false;
  gFire.fill(0);
  const r = uSpawn('ranger', 30, 30);
  G.map = { ...G.map, biome: 'snow', weather: 'clear' };
  G.night = false;
  expect(keys(r)).not.toContain('cold');
  G.night = true;
  expect(keys(r)).toContain('cold');
});

test('a tired, a badly hurt and a smoke-choked soldier each show their status; a fresh one shows none', () => {
  const r = uSpawn('ranger', 30, 30);
  G.night = false;
  expect(keys(r)).toEqual([]);
  r.tired = FATIGUE.show + 0.1;
  r.tiredAt = G.time;
  expect(keys(r)).toEqual(['tired']);
  r.tired = 0;
  r.hp = WOUNDED.below * r.def.hp - 1;
  expect(keys(r)).toEqual(['wounded']);
  r.hp = r.def.hp;
  gSmoke[cellIdx(r.x, r.z)] = 1;
  expect(keys(r)).toEqual(['choke']);
});
