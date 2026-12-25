// Check the completed defences of two unmodified campaigns, including the gate cells on the navigation grid.

import { DIRS4 } from '@wc3dev/rts/sim';
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { CITY } from '../data/ai.ts';
import { BATTERY } from '../data/batteries.ts';
import { BDEF } from '../data/buildings.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { CELL, cellIdx, gBld, gBlock, gGate, N } from '../world/grid.ts';
import { defendColony } from './horde-battery.ts';
import { HORDE_F as H, horde } from './horde-state.ts';

/** No open cell leads out of the keep except through a friendly gate, whatever stitches the last corners. */
function fortified() {
  if (G.step % SIM_HZ) return false;
  const home = BLD.find((b) => b.f === HUMAN && b.def.key === 'cc');
  if (!home) return false;
  const c = cellIdx(home.x, home.z);
  const r = CITY.front + 1;
  if (!DIRS4.every(([dx, dz]) => gGate[c + CITY.front * (dx + dz * N)] === 1)) return false;
  const seen = new Set([c + Math.ceil(BDEF.cc.w / 2)]);
  for (const k of seen) {
    const [x, z] = [(k % N) - (c % N), Math.floor(k / N) - Math.floor(c / N)];
    if (Math.max(Math.abs(x), Math.abs(z)) >= r) return false;
    for (const [dx, dz] of DIRS4) {
      const o = k + dx + dz * N;
      if (gBlock[o] === CELL.free && !gGate[o]) seen.add(o);
    }
  }
  return true;
}
test('a deputy encloses the command centre with four real gates and extends the same streets to outer gates', () => {
  newGame(0.6, 11);
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  let ring = false;
  let doors = false;
  expect(
    runSim(1250, () => {
      if (G.step % SIM_HZ) return false;
      ring ||= fortified();
      doors ||= BLD.filter((b) => b.alive && b.done && b.def.key === 'gate').length >= 8;
      return ring && doors;
    }),
  ).toBe(true);
}, 120000);
test('a forward court joins the horde gate to an outer door on both flanks', () => {
  const map = MAP_PRESETS.find((m) => m.id === 'frost_citadel')?.map;
  if (!map) throw Error('missing map');
  newGame(0.6, 29, map);
  const [x, z] = findRecommendedBase();
  expect(command({ t: 'foundBase', x, z })).toBe('');
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  expect(
    runSim(
      1600,
      () => G.step % SIM_HZ === 0 && BLD.filter((b) => b.done && b.alive && b.def.key === 'D02').length === 3,
    ),
  ).toBe(true);
  const line = horde()?.industry.line;
  if (!line?.court) throw Error('missing inner court');
  const c = cellIdx(line.x, line.z);
  const along = line.vertical ? N : 1;
  const forward = (line.vertical ? 1 : N) * Math.sign(line.vertical ? line.x - line.court.x : line.z - line.court.z);
  expect(gGate[c]).toBe(2);
  expect(gGate[c + forward * INDUSTRY.apron]).toBe(2);
  for (let d = 1; d < INDUSTRY.apron; d++) {
    expect(gBld[c + forward * d]).toBe(-1);
    for (const s of [-1, 1]) expect(BLD[gBld[c + forward * d + s * along * INDUSTRY.bastion]].def.key).toBe('D01');
  }
}, 120000);

test('colony flank emplacements require research and leave the production reserve untouched', () => {
  newGame(2.5, 4);
  runSim(3, () => false);
  const r = horde()?.industry;
  if (!r) throw Error('no colony');
  const w = wallet(H);
  const price = BDEF.D03;
  const stock = BATTERY.stock[4];
  const raise = () => {
    for (let i = 0; i < 16; i++) {
      G.time += INDUSTRY.wallRetry;
      defendColony(r.line);
    }
  };
  const guns = () => BLD.filter((b) => b.f === H && b.alive && b.def.key === 'D03');
  w.bone = price.bone ?? 0;
  w.essence = stock + (price.essence ?? 0);
  raise();
  expect(guns()).toHaveLength(0);
  r.tech.push('blood');
  w.essence--;
  raise();
  expect(guns()).toHaveLength(0);
  w.essence++;
  raise();
  expect(guns()).toHaveLength(1);
  expect(w.essence).toBe(stock);
  expect(w.bone).toBe(0);
});
