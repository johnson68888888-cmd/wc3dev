// Default campaigns must fund a complete, navigable wall and keep the breach open before paying for repairs.
import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { openGround, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { CAMP_F, HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { astar, losFree } from '../world/flow.ts';
import { cellIdx, gBld, gGate, N } from '../world/grid.ts';
import { HORDE_F as H, horde } from './horde-state.ts';

test.each([true, false])('only horde routes cross a D02, vertical %s', (vertical) => {
  newGame(1, 4);
  openGround(10, 12, 7);
  const b = placeBuilding('D02', 10.5, 12.5, true, H, vertical);
  const x = vertical ? 2 : 0;
  const z = vertical ? 0 : 2;
  const path = [b.x - x, b.z - z, b.x + x, b.z + z] as const;
  expect(losFree(...path, H)).toBe(true);
  for (const f of [HUMAN, CAMP_F]) expect(losFree(...path, f)).toBe(false);
  expect(astar(...path, 128, H)).toEqual([[b.x + x, b.z + z]]);
  bDestroy(b);
  expect(losFree(...path, HUMAN)).toBe(true);
});

test('the colony seals both wings, saves the passage and cannot instantly refill a breach', () => {
  newGame(1, 6);
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  const ready = () => BLD.find((b) => b.alive && b.done && b.def.key === 'D02');
  expect(runSim(900, () => !!ready())).toBe(true);
  const gate = ready();
  const line = horde()?.industry.line;
  if (!gate || !line) throw Error('no rampart');
  const center = cellIdx(gate.x, gate.z);
  const delta = line.vertical ? N : 1;
  for (let i = -line.wing - 1; i <= line.wing + 1; i++) {
    const c = center + i * delta;
    const b = BLD[gBld[c]];
    expect(b.f).toBe(H);
    expect(b.def.key).toBe(Math.abs(i) < 2 ? 'D02' : 'D01');
    expect(gGate[c]).toBe(Math.abs(i) < 2 ? 2 : 0);
  }
  bDestroy(gate);
  expect(runSim(I.wallRetry + 4, () => !!horde()?.industry.breach)).toBe(true);
  const reopen = horde()?.industry.breach ?? 0;
  const save = saveGame();
  const hash = stateHash();
  runSim(I.rebuild - 1);
  expect(G.time).toBeLessThan(reopen);
  expect(gBld[center]).toBe(-1);
  loadGame(save);
  expect(stateHash()).toBe(hash);
  expect(runSim(200, () => !!ready())).toBe(true);
  expect(ready()?.id).not.toBe(gate.id);
  expect(gGate[center]).toBe(2);
}, 120000);

test('a funded courtyard has a continuous perimeter, two passages and an opposing fortified town', () => {
  newGame(1, 3, { ...DEFAULT_MAP, seed: 3 });
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  const complete = () => BLD.filter((b) => b.alive && b.done && b.def.key === 'D02').length === 2;
  expect(runSim(1600, complete)).toBe(true);
  const line = horde()?.industry.line;
  if (!line?.court) throw Error('no courtyard');
  auditCourt(cellIdx(line.court.x, line.court.z), line.wing + 1, line.vertical);
  auditTown();
}, 120000);
function auditCourt(c: number, r: number, vertical: boolean) {
  for (let x = -r; x <= r; x++)
    for (let z = -r; z <= r; z++) {
      if (Math.max(Math.abs(x), Math.abs(z)) !== r) continue;
      const i = c + x + z * N;
      const door = Math.abs(vertical ? z : x) < 2;
      expect(BLD[gBld[i]]?.def.key).toBe(door ? 'D02' : 'D01');
      expect(gGate[i]).toBe(door ? 2 : 0);
    }
}
function auditTown() {
  const gate = BLD.find((b) => b.alive && b.done && b.def.key === 'gate');
  if (!gate) throw Error('no town gate');
  const stride = gate.def.w === 3 ? 1 : N;
  for (const i of [-2, 2]) {
    const shoulder = BLD[gBld[cellIdx(gate.x, gate.z) + i * stride]];
    expect(shoulder?.f).toBe(HUMAN);
    expect(['wall', 'swall']).toContain(shoulder?.def.key);
  }
  expect(
    BLD.filter((b) => b.done && b.alive && b.def.key === 'tower' && Math.hypot(b.x - gate.x, b.z - gate.z) < 12).length,
  ).toBeGreaterThanOrEqual(2);
}
