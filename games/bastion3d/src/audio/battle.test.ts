// Exercise live rank, material, ambient and weapon routing without a renderer or a real audio device.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MIX } from '../data/battle-sound.ts';
import { GUARD_RANK } from '../data/hall-posts.ts';
import { HOST } from '../data/legion.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { E } from '../sim/events.ts';
import { PERCH_SOURCE } from '../units/proj-store.ts';
import { UNIT_INDEX } from '../units/units.ts';

vi.mock('../render/camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 } }));
vi.mock('../world/vision.ts', async (original) => ({
  ...(await original<typeof import('../world/vision.ts')>()),
  inSight: (x: number) => x >= 0,
}));
vi.mock('./sound-at.ts', () => ({ cueAt: vi.fn() }));

import { clearBattleSounds } from './battle.ts';
import { listen } from './feedback.ts';
import { Snd } from './sound.ts';
import { cueAt } from './sound-at.ts';
import { calamityArrival, calamityCharge } from './sovereigns.ts';

const heard = () => vi.mocked(cueAt).mock.calls.map((c) => c[2]);

beforeEach(() => {
  Snd.on = true;
  clearBattleSounds();
  vi.spyOn(performance, 'now').mockReturnValue(15);
});
afterEach(() => {
  Snd.on = false;
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

test('the last model of a disappearing foe selects its body', () => {
  listen(E.zombieDie, 2, 3, GUARD_RANK.N01, ZTYPE.fat);
  listen(E.zombieDie, 2, 3, GUARD_RANK.N02, ZTYPE.fat);
  listen(E.zombieDie, 2, 3, GUARD_RANK.V12, ZTYPE.fat);
  listen(E.zombieDie, 2, 3, -(HOST.findIndex((u) => u.id === 'U04') + 1), ZTYPE.fat);
  listen(E.zombieDie, 2, 3, -(HOST.findIndex((u) => u.id === 'F02') + 1), ZTYPE.fat);
  expect(heard()).toEqual(['body-heavy-die', 'body-wings-die', 'body-robe-die', 'body-bug-die', 'body-burden-die']);
});

test('a muffled swarm cannot reserve a key. Nearby attackers share a pair of sounds per type', () => {
  listen(E.zombieBlow, -1, 3, ZRANK.none, ZTYPE.walker);
  listen(E.zombieBlow, 1000, 3, ZRANK.none, ZTYPE.walker);
  expect(heard()).toEqual([]);
  for (let j = 0; j < 10000; j++) listen(E.zombieBlow, 1, 1, ZRANK.none, j % 3);
  expect(heard()).toEqual([
    'atk-claw',
    'unit-walker-order',
    'atk-claw2',
    'unit-runner-order',
    'atk-smash',
    'unit-fat-order',
  ]);
  vi.mocked(performance.now).mockReturnValue(15 + MIX.swarm.gap);
  listen(E.zombieBlow, 1, 1, ZRANK.none, ZTYPE.walker);
  expect(heard().slice(6)).toEqual(['atk-claw']);
});

test('a shot samples its actual source, including when multiple buildings use the same projectile', () => {
  for (const id of [PERCH_SOURCE.spike, PERCH_SOURCE.dock, PERCH_SOURCE.acid, UNIT_INDEX.ranger + 1]) {
    listen(E.projFired, 1, 1, 1, id);
  }
  expect(heard().slice(0, 4)).toEqual(['atk-bone', 'atk-artillery', 'atk-spit', 'atk-bow']);
  listen(E.garrison, 1, 1, 1, 0);
  listen(E.garrison, 1, 1, 0, 0);
  expect(heard().slice(-2)).toEqual(['job-recall', 'job-lift']);
});

test('a masked emperor and a transformed bat use wordless calls. The widow speaks only in her first form', () => {
  const speak = vi.spyOn(Snd, 'playCue').mockImplementation(() => {});
  for (const kind of ['N01', 'N02', 'V12', 'V13'] as const) calamityArrival(kind);
  expect(speak.mock.calls.map((c) => c[0])).toEqual([
    'unit-fallen-emperor-select',
    'unit-eclipsed-god-select',
    'unit-pale-widow-select',
    'en:pale-widow:select',
    'unit-blood-ancestor-select',
  ]);
  calamityCharge('N01', 'Sunder', 2, 3);
  calamityCharge('N02', 'Seven', 2, 3);
  expect(heard()).toEqual(['unit-fallen-emperor-order', 'unit-eclipsed-god-order']);
});
