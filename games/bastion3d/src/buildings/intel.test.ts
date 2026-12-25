// Sighting thresholds are crossed only while a player unit can see a corner or the centre.

import { expect, test } from 'vitest';
import { workApply } from '../ai/horde-orders.ts';
import { HORDE_F as H } from '../ai/horde-state.ts';
import { FACTORIES } from '../data/horde-sites.ts';
import { openGround } from '../dev/test-fixtures.ts';
import { industryProgress } from '../hud/horde-progress.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { visionUpdate } from '../world/vision.ts';
import { placeBuilding } from './buildings.ts';
import { inspectable, scoutStep } from './scout.ts';

test('unseen production never alerts and a stale report cannot reveal later progress', () => {
  newGame(1, 4);
  openGround(42, 44, 14);
  const b = placeBuilding('F03', 42, 45, true, H);
  Object.assign(wallet(H), { essence: 400, bone: 200, soul: 200 });
  workApply(b.id, 'F03');
  function sample(part: number) {
    G.time = part * FACTORIES.F03.seconds;
    EV.clear();
    visionUpdate();
    scoutStep();
    return Array.from(EV.kind.slice(0, EV.n)).filter((k, i) => k === E.sighting && EV.id[i] === b.id).length;
  }
  expect(sample(0.1)).toBe(0);
  const s = uSpawn('ranger', 42, 38);
  expect(sample(0.2)).toBe(1);
  expect(sample(0.3)).toBe(0);
  expect(sample(0.52)).toBe(1);
  const previous = structuredClone(G.siege.intel);
  s.x = 0;
  s.z = 0;
  expect(sample(0.83)).toBe(0);
  expect(inspectable(b)).toBe(false);
  expect(industryProgress(b)).toBeUndefined();
  expect(G.siege.intel).toEqual(previous);
  s.x = 42;
  s.z = 38;
  expect(sample(0.9)).toBe(1);
  expect(industryProgress(b)?.pct).toBe(90);
  expect(sample(0.91)).toBe(0);
});
