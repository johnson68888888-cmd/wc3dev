// Movement and collection use real orders to the mine or wreck centre, never a teleport into the model.
import { expect, test } from 'vitest';
import { MAP_SITE } from '../data/map-layer.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { flowEnter } from '../world/flow.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { blockedAt, CAMP, CELL, cellIdx, gBlock } from '../world/grid.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { LAYER } from './layer-gen.ts';

function start(map: string, id: string) {
  const preset = MAP_PRESETS.find((p) => p.id === map);
  if (!preset) throw new Error(map);
  newGame(1, 1, preset.map);
  if (!G.founded) foundBaseAt(CAMP.x, CAMP.z, false);
  Z.n = 0;
  for (const s of SOL) s.alive = false;
  const k = preset.layer.sites.findIndex((s) => s.id === id);
  const { x, z } = LAYER.sites[k];
  return { k, x, z, c: cellIdx(x, z) };
}

test.each([
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
])('mine approach from %i,%i stops on the near side and captures', (dx, dz) => {
  const { k, x, z, c } = start('ring_fortress', 'mine_sw');
  const s = uSpawn('iron', x + 5 * dx, z + 5 * dz);
  expect(command({ t: 'order', kind: 'move', ids: [s.id], x, z })).toBe('');
  runSim(MAP_SITE.takeT + 2, undefined, () => expect(blockedAt(s.x, s.z)).toBe(false));
  expect((s.x - x) * dx + (s.z - z) * dz).toBeGreaterThan(1);
  expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(4);
  expect(G.scn.own[k]).toBe(1);
  expect(flowEnter(c)).toBe(Number.POSITIVE_INFINITY);
});

test('loading a save with units inside a formerly walkable mine puts both sides outside', () => {
  const { x, z, c } = start('ring_fortress', 'mine_sw');
  gBlock[c] = CELL.free;
  const s = uSpawn('guardsman', x, z);
  const i = zSpawn(ZTYPE.walker, x, z);
  loadGame(saveGame());
  expect(gBlock[c]).toBe(CELL.site);
  expect(blockedAt(SOL[s.slot].x, SOL[s.slot].z)).toBe(false);
  expect(blockedAt(Z.x[i], Z.z[i])).toBe(false);
});

test('a wreck opens from outside and stays walkable only in the collected save', () => {
  const { x, z, c, k } = start('harbor_bastion', 'wreck_n');
  expect(gBlock[c]).toBe(CELL.site);
  const s = uSpawn('iron', x, z + 4);
  const closed = saveGame();
  expect(command({ t: 'order', kind: 'move', ids: [s.id], x, z })).toBe('');
  expect(runSim(4, () => !!G.scn.own[k])).toBe(true);
  expect(blockedAt(x, z)).toBe(false);
  const opened = saveGame();
  loadGame(closed);
  expect(gBlock[c]).toBe(CELL.site);
  loadGame(opened);
  expect(gBlock[c]).toBe(CELL.free);
  start('harbor_bastion', 'wreck_n');
  expect(gBlock[c]).toBe(CELL.site);
});
