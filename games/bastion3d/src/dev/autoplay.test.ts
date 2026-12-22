// The scripted player builds around wherever its base stands, not around the map centre (roadmap 5.1, point 1).

import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { BOT } from '../data/autoplay.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { botThink } from './autoplay.ts';

test('on an edge-spawn map the bot builds near its own command centre', () => {
  newGame(1, 3, { ...DEFAULT_MAP, spawn: 'edge' });
  G.nextWave = 1e9;
  const every = Math.round(BOT.think * SIM_HZ);
  for (let i = 0; i < 60 * SIM_HZ; i++) {
    if (i % every === 0) botThink('watcher');
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
  expect(cc && Math.hypot(cc.x, cc.z)).toBeGreaterThan(20);
  const built = BLD.filter((b) => b.alive && b.f === cc?.f && b.def.key !== 'cc');
  expect(built.length).toBeGreaterThan(2);
  const far = Math.max(...built.map((b) => Math.hypot(b.x - (cc?.x ?? 0), b.z - (cc?.z ?? 0))));
  expect(far).toBeLessThan(Math.max(...Object.values(BOT.ring).map((r) => r[1])) + 4);
});

test('on a pick-your-base map the bot founds its base first', () => {
  newGame(1, 3, { ...DEFAULT_MAP, spawn: 'pick' });
  expect(G.founded).toBe(false);
  botThink('watcher');
  expect(G.founded).toBe(true);
});
