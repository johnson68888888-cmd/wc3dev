// Sim step time, allocation and flow-field cost at the DESIGN.md scale target (3000 zombies sieging the camp).
// Run: npm run bench.
import { machineScale, simAllocBytes } from '@wc3dev/devtools/bench';
import { expect, test } from 'vitest';
import { aiStep } from '../ai/ai-step.ts';
import { think } from '../ai/brain.ts';
import { controlStep } from '../ai/control.ts';
import { DEPUTY_BRAIN } from '../ai/deputy.ts';
import { HERO_BRAIN } from '../ai/hero-brain.ts';
import { HORDE_BRAIN } from '../ai/horde.ts';
import { BLD } from '../buildings/buildings.ts';
import { CITY, DEPUTY } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import {
  army,
  deputySiege,
  empoweredArmy,
  fullSiege,
  heroSiege,
  hordeBaseSiege,
  hordeSiege,
  STEP_ALLOC_BUDGET,
  siege,
  siegeStep,
  warmFullSiege,
} from '../dev/siege-fixture.ts';
import { computeFlow } from '../world/flow.ts';
import { Z } from '../zombies/zombies.ts';
import { command } from './commands.ts';
import { CAN_HIT, FLOW_F, HUMAN, hitRow, isEnemy } from './faction.ts';
import { G } from './game-state.ts';
import { SIM_HZ } from './sim.ts';

/** Desktop sim budget per 20 Hz step, ms (docs/rules/performance.md); a step that rebuilds the flow field included. */
const STEP_BUDGET_MS = 4;
let stepMs = 0;
/** The time budget on this machine, measured just before each timed bench: CI runners differ by up to ~1.6× in
 *  speed, and a shared runner's speed drifts within a run (docs/rules/performance.md, Benchmarks). */
function budgetMs(what: string): number {
  const scale = machineScale();
  console.log(`${what}: budget ${(STEP_BUDGET_MS * scale).toFixed(2)} ms (machine scale ${scale.toFixed(2)})`);
  return STEP_BUDGET_MS * scale;
}

test('siege, 3000 zombies', async ({ bench }) => {
  siege();
  for (let i = 0; i < 40; i++) siegeStep(); // the horde reaches the walls
  const budget = budgetMs('step');
  stepMs = (await bench('simStep (20 Hz)', siegeStep).run({ time: 3000 })).latency.p50;
  expect(stepMs).toBeLessThan(budget);
}, 60_000);

/** Steps timed per fresh army: its soldiers thin the horde to a quarter within ≈ 1200 steps. */
const ARMY_WINDOW = 200;
let armySteps = 0;
function armyRefresh(): void {
  if (armySteps++ % ARMY_WINDOW) return;
  army();
  for (let i = 0; i < 40; i++) siegeStep();
}

test('siege fought by 60 soldiers and a geared hero', async ({ bench }) => {
  const budget = budgetMs('army step');
  const run = bench('simStep, army (20 Hz)', { beforeEach: armyRefresh }, siegeStep).run({ time: 3000 });
  const ms = (await run).latency.p50;
  console.log(`army step: ${ms.toFixed(2)} ms (median)`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

test('aura, growth, shields, bursts, piercing and chains over 3000 siege zombies', async ({ bench }) => {
  const budget = budgetMs('empowered army');
  let steps = 0;
  function beforeEach(): void {
    if (steps++ % ARMY_WINDOW) return;
    empoweredArmy();
    for (let i = 0; i < 200; i++) siegeStep();
    expect(G.troopWar.queue.length).toBeGreaterThan(0);
  }
  const ms = (await bench('empowered army (20 Hz)', { beforeEach }, siegeStep).run({ time: 2400 })).latency.p50;
  console.log(`empowered army: ${ms.toFixed(3)} ms (median)`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

test('an empowered army stays inside the step allocation budget', () => {
  const a = simAllocBytes({
    module: 'games/bastion3d/src/dev/siege-fixture.ts',
    setup: empoweredArmy.name,
    step: siegeStep.name,
  });
  console.log('empowered army B/step', a.bytes);
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);

test('flow field over the siege base', async ({ bench }) => {
  siege();
  const budget = budgetMs('step + flow');
  const flowMs = (await bench('computeFlow', computeFlow).run({ time: 2000 })).latency.p50;
  console.log(`step + flow: ${stepMs.toFixed(2)} + ${flowMs.toFixed(2)} ms (medians)`);
  expect(stepMs + flowMs).toBeLessThan(budget);
}, 60_000);

/** Most the faction lookups may add to a step, ms (design/horde-buildings.md 2.4): one relation check per zombie
 *  (a full target scan) and one per building (the flow field's sources) is more than any step does. */
const RELATION_BUDGET_MS = 0.05;
let relSeen = 0;
function relationPass(): void {
  const row = hitRow(HUMAN);
  for (let i = 0; i < Z.n; i++) relSeen += CAN_HIT[row + Z.f[i]];
  for (const b of BLD) if (b && isEnemy(FLOW_F, b.f)) relSeen++;
}

test('faction relation checks over the whole siege crowd', async ({ bench }) => {
  siege();
  for (let i = 0; i < 40; i++) siegeStep();
  const budget = RELATION_BUDGET_MS * machineScale();
  const ms = (await bench('relation pass', relationPass).run({ time: 1000 })).latency.p50;
  console.log(`relation pass: ${ms.toFixed(4)} ms (median), budget ${budget.toFixed(3)} ms, ${relSeen > 0}`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

/** Most one build-deputy think may take, ms (design/faction-ai.md 4.5: an AI step's peak). */
const THINK_BUDGET_MS = 0.6;

/** Reserve one tenth of the 0.5 ms average AI step budget (design/autopilot.md §7) for idle checks. */
const IDLE_BUDGET_MS = 0.05;

test('idle checks with every building in the siege taken over', async ({ bench }) => {
  deputySiege();
  const buildings = BLD.filter((b) => b.ai).map((b) => b.id);
  expect(buildings.length).toBeGreaterThan(0);
  expect(command({ t: 'ctl', ids: { buildings }, ai: false })).toBe('');
  const budget = IDLE_BUDGET_MS * machineScale();
  const ms = (await bench('idle return', () => controlStep(SIM_HZ)).run({ time: 1000 })).latency.p50;
  expect(ms).toBeLessThan(budget);
}, 60_000);

// Measure every slot of the same siege. Compare medians across repeated windows to suppress scheduling noise.
test('L4 brains over a 3000-zombie siege', () => {
  const scale = machineScale();
  const means: number[] = [];
  const peaks: number[] = [];
  const steps = Math.round(ARMY.command * SIM_HZ);
  for (let run = 0; run < 15; run++) {
    fullSiege();
    for (let i = 0; i < steps; i++) siegeStep();
    let total = 0;
    let peak = 0;
    for (let i = 0; i < steps; i++) {
      G.step++;
      const start = performance.now();
      aiStep(1 / SIM_HZ);
      controlStep(SIM_HZ);
      const ms = performance.now() - start;
      total += ms;
      peak = Math.max(peak, ms);
    }
    means.push(total / steps);
    peaks.push(peak);
  }
  const median = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1];
  console.log('L4 ms/step, medians', { mean: median(means), peak: median(peaks), scale });
  expect(median(means)).toBeLessThanOrEqual(ARMY.average * scale);
  expect(median(peaks)).toBeLessThanOrEqual(ARMY.peak * scale);
}, 60000);

test('L4 siege stays inside the step allocation budget', () => {
  // V8 can deoptimize zombie movement during a sample. Compare identical windows across fresh processes.
  const samples = Array.from({ length: 5 }, () =>
    simAllocBytes({
      module: 'games/bastion3d/src/dev/siege-fixture.ts',
      setup: warmFullSiege.name,
      step: siegeStep.name,
    }),
  ).sort((a, b) => a.bytes - b.bytes);
  const median = samples[samples.length >> 1];
  console.log(
    'L4 siege B/step',
    samples.map((a) => a.bytes),
    'median',
    median.bytes,
  );
  expect(median.bytes, median.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60000);

test('hero brain over a 3000-zombie siege', async ({ bench }) => {
  heroSiege();
  for (let i = 0; i < 40; i++) siegeStep();
  expect(HERO_BRAIN.sense()).toBe(true);
  const scale = machineScale();
  const steps = Math.round(SIM_HZ * HERO_BRAIN.period);
  const heroThink = (): void => void (HERO_BRAIN.sense() && think(HERO_BRAIN));
  const latency = (await bench('hero think', heroThink).run({ time: 2000 })).latency;
  const ms = latency.p50;
  const mean = latency.mean / steps;
  console.log(`hero: ${ms.toFixed(4)} ms median/think, ${mean.toFixed(5)} ms mean/step, scale ${scale.toFixed(2)}`);
  expect(ms / steps).toBeLessThanOrEqual(0.1 * scale);
  expect(mean).toBeLessThanOrEqual(0.1 * scale);
}, 60000);

test('hero brain siege stays inside the step allocation budget', () => {
  const a = simAllocBytes({
    module: 'games/bastion3d/src/dev/siege-fixture.ts',
    setup: heroSiege.name,
    step: siegeStep.name,
    // V8 still recompiles the army's hot functions around step 1500
    warm: 2100,
  });
  console.log(`hero siege: ${a.bytes} B/step`);
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60000);

test('build deputy thinking over the siege base, walls breaking', async ({ bench }) => {
  deputySiege();
  for (let i = 0; i < 400; i++) siegeStep(); // walls are broken and falling: the deputy has ≈ 25 candidates
  const budget = THINK_BUDGET_MS * machineScale();
  const deputyThink = (): void => void (DEPUTY_BRAIN.sense() && think(DEPUTY_BRAIN));
  const ms = (await bench('deputy think', deputyThink).run({ time: 2000 })).latency.p50;
  console.log(`deputy think: ${ms.toFixed(3)} ms (median), budget ${budget.toFixed(2)} ms`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

test('L3 construction and maintenance over 3000 siege zombies', async ({ bench }) => {
  deputySiege();
  for (let i = 0; i < 40; i++) siegeStep();
  expect(command({ t: 'deputy', level: 3 })).toBe('');
  const scale = machineScale();
  const steps = Math.round(DEPUTY.think * SIM_HZ);
  const cycle = (): void => {
    for (let i = 0; i < steps; i++) DEPUTY_BRAIN.yieldStep();
    if (DEPUTY_BRAIN.sense()) think(DEPUTY_BRAIN);
  };
  const { p50: median, mean } = (await bench('L3 think cycle', cycle).run({ time: 2000 })).latency;
  console.log(
    `L3: ${median.toFixed(4)} ms/cycle (median), ${(median / steps).toFixed(5)} ms/step, ` +
      `mean ${(mean / steps).toFixed(5)} ms/step, machine scale ${scale.toFixed(2)}`,
  );
  expect(mean / steps).toBeLessThan(CITY.budget * scale);
  expect(median / steps).toBeLessThan(CITY.budget * scale);
}, 60_000);

test('horde commander thinking over the siege, four squads holding', async ({ bench }) => {
  hordeSiege();
  for (let i = 0; i < 40; i++) siegeStep();
  const budget = THINK_BUDGET_MS * machineScale();
  const hordeThink = (): void => void (HORDE_BRAIN.sense() && think(HORDE_BRAIN));
  const ms = (await bench('horde think', hordeThink).run({ time: 2000 })).latency.p50;
  console.log(`horde think: ${ms.toFixed(3)} ms (median), budget ${budget.toFixed(2)} ms`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

test('the whole horde faction: 20 buildings, rot and a lane over the siege', async ({ bench }) => {
  hordeBaseSiege();
  for (let i = 0; i < 40; i++) siegeStep();
  const budget = budgetMs('horde-base step');
  const ms = (await bench('simStep, horde base (20 Hz)', siegeStep).run({ time: 3000 })).latency.p50;
  console.log(`horde-base step: ${ms.toFixed(2)} ms (median), plain siege ${stepMs.toFixed(2)} ms`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

test('a siege step allocates almost nothing', () => {
  const a = simAllocBytes({ module: 'games/bastion3d/src/dev/siege-fixture.ts', setup: 'siege', step: 'siegeStep' });
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);

test('a step of the siege fought by soldiers and a geared hero allocates almost nothing', () => {
  const a = simAllocBytes({
    module: 'games/bastion3d/src/dev/siege-fixture.ts',
    setup: army.name,
    step: siegeStep.name,
  });
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);

test('a step of the siege with the horde commander on allocates almost nothing', () => {
  const a = simAllocBytes({
    module: 'games/bastion3d/src/dev/siege-fixture.ts',
    setup: hordeSiege.name,
    step: siegeStep.name,
  });
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);

test('a step of the siege with the build deputy on allocates almost nothing', () => {
  const a = simAllocBytes({
    module: 'games/bastion3d/src/dev/siege-fixture.ts',
    setup: deputySiege.name,
    step: siegeStep.name,
  });
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);
