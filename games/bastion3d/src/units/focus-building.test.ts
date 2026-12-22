// Manual structure focus orders across attack ranges, queues and save boundaries.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { command } from '../sim/commands.ts';
import { SOL, uSpawn } from './units.ts';

test.each(['guardsman', 'ranger', 'mortar'] as const)(
  '%s approaches and hits the requested spike despite a closer target',
  (key) => {
    freshGame(true, 'off');
    openGround(10, 12, 12);
    const s = uSpawn(key, -1, 12);
    const other = placeBuilding('totem', 2, 17, true);
    const b = placeBuilding('spike', 21, 12, true);
    other.seen = b.seen = true;
    expect(command({ t: 'attackBuilding', ids: [s.id], id: b.id })).toBe('');
    expect(runSim(14, () => b.hp < b.mhp)).toBe(true);
    expect(other.hp).toBe(other.mhp);
    expect(s.order.kind).toBe('target');
  },
);

test('queued hostile focus survives a save and rejects friendly, unknown and destroyed targets', () => {
  freshGame(true, 'off');
  openGround(10, 12, 12);
  const s = uSpawn('ranger', 0, 12);
  const b = placeBuilding('spike', 15, 12, true);
  const focus = { t: 'attackBuilding' as const, ids: [s.id], id: b.id, queued: true as const };
  expect(command({ ...focus, id: BLD[0].id })).toBeTruthy();
  b.seen = false;
  expect(command(focus)).toBeTruthy();
  b.seen = true;
  command({ t: 'order', ids: [s.id], kind: 'move', x: 3, z: 12 });
  expect(command(focus)).toBe('');
  expect(s.qn).toBe(1);
  loadGame(saveGame());
  expect(runSim(10, () => BLD[b.id].hp < b.mhp)).toBe(true);
  BLD[b.id].alive = false;
  expect(command(focus)).toBeTruthy();
  runSim(0.2);
  expect(SOL[s.slot].order.kind).not.toBe('target');
});
