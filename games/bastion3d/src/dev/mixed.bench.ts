// End-to-end AI budget probe. The timing wrapper only exists in this benchmark, never in game state.
import { rng, TAU } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { aiStep } from '../ai/ai-step.ts';
import { playerDeputy } from '../ai/control-state.ts';
import { issue } from '../ai/issue.ts';
import { FACTION } from '../data/factions.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { NIGHT } from '../data/night.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { ZTYPE } from '../data/zombies.ts';
import { command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { orderedSoldiers, SOL, uSpawn } from '../units/units.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';

const size = 3000;
function setup() {
  newGame(2.2, 5, DEFAULT_MAP, { ...DEFAULT_RULES, allies: true, horde: 'full' });
  const random = rng(42);
  for (let i = 0; i < 60; i++) uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 10) - 5, 2 + Math.floor(i / 10));
  for (let i = 0; i < size; i++) {
    const a = random() * TAU;
    const d = 24 + random() * 30;
    zSpawn(i % 8 ? ZTYPE.walker : ZTYPE.runner, d * Math.cos(a), d * Math.sin(a), true, 1);
  }
  expect(Z.n).toBeGreaterThanOrEqual(size);
  expect(command({ t: 'deputy', level: 4 })).toBe('');
  G.nextWave = G.time + NIGHT.dusk + 2;
}

const samples: number[] = [];
let orders = 0;
let orderMs = 0;
function timed(dt: number) {
  const t = performance.now();
  aiStep(dt);
  if (G.step === 83) {
    const start = performance.now();
    for (const s of SOL)
      if (s.f === HUMAN && s.alive && !issue({ t: 'order', kind: 'attack', ids: [s.id], x: 8, z: 9 })) orders++;
    orderMs = performance.now() - start;
  }
  samples.push(performance.now() - t);
}

function summary(values: number[]) {
  values.sort((a, b) => a - b);
  const at = (q: number) => Number(values[Math.ceil(values.length * q) - 1].toFixed(4));
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}

function measure(n: number) {
  setup();
  samples.length = 0;
  orders = 0;
  const steps: number[] = [];
  const h = G.factions[FACTION.horde].mem;
  const ally = G.factions[FACTION.ally].mem;
  const army = playerDeputy().army;
  if (!army) throw Error('L4 required');
  let commander = 0;
  let together = 0;
  expect(G.night).toBe(false);
  for (let i = 0; i < n; i++) {
    const before = army.thinks;
    const a = ally.thinks;
    const b = h.thinks;
    const t = performance.now();
    simStep(1 / SIM_HZ, timed);
    steps.push(performance.now() - t);
    if (ally.thinks !== a && h.thinks !== b) together++;
    if (ally.thinks !== a && army.thinks !== before) commander++;
    EV.clear();
  }
  expect(G.night).toBe(true);
  expect(orders).toBeGreaterThanOrEqual(60);
  expect(ally.thinks).toBeGreaterThan(0);
  expect(h.thinks).toBeGreaterThan(0);
  console.log({ steps: n, together, commander, orders, orderMs, ally: ally.thinks, horde: h.thinks });
  console.table({ ai: summary(samples), sim: summary(steps) });
}

test('mixed siege crosses dusk with L4, allied town, full horde and a mass retarget', () => {
  measure(200);
  measure(160);
  setup();
  const ids = SOL.filter((s) => s.f === HUMAN && s.alive)
    .slice(0, 60)
    .map((s) => [s.id]);
  expect(ids).toHaveLength(60);
  let hits = 0;
  const t = performance.now();
  for (let i = 0; i < 1000; i++) for (const id of ids) for (let j = 0; j < 3; j++) hits += orderedSoldiers(id).length;
  console.log('lookup ms per three passes for', ids.length, 'units', (performance.now() - t) / 1000);
  expect(hits).toBe(3000 * ids.length);
}, 60000);
