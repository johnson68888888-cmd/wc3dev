// Full delegation is driven by one logged command. Keep both a checkpoint and a whole-match regression.
// Save 94 includes shared projects and queued doctrine choices.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { DEPUTY_STYLE } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { LOBBY_DEFAULT_MAP } from '../data/map.ts';
import { TECH_MAX } from '../data/research.ts';
import { UDEF } from '../data/units.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ } from '../sim/sim.ts';
import { SOL, UNIT_KEYS } from '../units/units.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { heroPilot, playerDeputy } from './control-state.ts';

test('L4 establishes training on the recommended highland start by the second wave', () => {
  newGame(1, LOBBY_DEFAULT_MAP.seed, LOBBY_DEFAULT_MAP);
  const [x, z] = findRecommendedBase();
  expect(command({ t: 'foundBase', x, z })).toBe('');
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  const training = () => BLD.some((b) => b.alive && b.def.key === 'barracks' && b.queue.length > 0);
  const result = runSim(G.rules.waveGap * 2, training);
  expect(result).toBe(true);
}, 90000);

function start(seed = 5) {
  newGame(1, seed);
  expect(command({ t: 'deputy', level: 4 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  expect(heroPilot().on).toBe(true);
  return a;
}

test('pre-L4 city and independent hero keep their seed 5 hashes at step 2400', () => {
  for (const [level, pilot, hash] of [
    [2, false, '2e571b56'],
    [3, false, 'e92acf61'],
    [3, true, '5ff16bae'],
  ] as const) {
    newGame(1, 5);
    command({ t: 'deputy', level, on: true });
    if (pilot) command({ t: 'heroPilot', on: true });
    runSim(121, () => G.step === 2400);
    expect(stateHash()).toBe(hash);
  }
}, 90000);

test('command replay and loading mid-wave reproduce squad orders, quotas and ownership', () => {
  start();
  runSim(125);
  const checkpoint = saveGame();
  const mid = stateHash();
  runSim(65);
  const end = stateHash();
  const step = G.step;
  expect(CMD.log).toHaveLength(1);
  replayGame(1, 5, [...CMD.log], step);
  expect(stateHash()).toBe(end);
  loadGame(checkpoint);
  expect(stateHash()).toBe(mid);
  runSim(66, () => G.step === step);
  expect(stateHash()).toBe(end);
}, 90000);

type Counts = {
  camps: number;
  casts: number;
  trained: number;
  placed: number;
  garrison: number;
  late: number;
  field: number;
};
function wave(counts: Counts): void {
  const a = playerDeputy().army;
  if (!a) return;
  for (const b of BLD) counts.garrison += b.garN;
  let field = 0;
  for (const s of SOL) {
    if (s.alive && !s.def.hero && !s.def.summon) field++;
    if (!s.alive || a.squad[s.slot] !== ARMY.sortie || a.ids[s.slot] !== s.id) continue;
    if (Math.hypot(s.x - CAMP.x, s.z - CAMP.z) > BDEF.cc.terr) counts.late++;
  }
  counts.field = Math.max(counts.field, field);
}
function record(counts: Counts): void {
  for (let k = 0; k < EV.n; k++) {
    const e = EV.kind[k];
    if (e === E.campCleared) counts.camps++;
    if (e === E.heroCast) counts.casts++;
    if (e === E.trained && !UDEF[UNIT_KEYS[EV.id[k]]].hero) counts.trained++;
    if (e === E.placed) counts.placed++;
    if (e === E.waveStart) wave(counts);
  }
}

test('normal seed 5 wins unattended with an active city, hero and army', () => {
  const a = start(5);
  const counts = { camps: 0, trained: 0, casts: 0, placed: 0, garrison: 0, late: 0, field: 0 };
  runSim(
    1500,
    () => G.over,
    () => record(counts),
  );
  expect(G.won).toBe(true);
  expect(counts.late).toBe(0);
  expect(counts.field).toBeGreaterThan(DEPUTY_STYLE.balanced.soldiers);
  for (const key of ARMY.tech) expect(G.tech[key]).toBeGreaterThanOrEqual(TECH_MAX);
  expect(playerDeputy().fullSteps).toBe(G.step);
  expect(Math.abs(a.thinks - G.step / (ARMY.command * SIM_HZ))).toBeLessThan(2);
  const { camps, trained, casts, placed, garrison } = counts;
  // A focused patrol can strike a visible factory while the regular escort stays in reserve.
  expect(a.sorties + a.patrol.attacks).toBeGreaterThan(0);
  for (const count of [a.orders, camps, trained, casts, placed, garrison]) expect(count).toBeGreaterThan(0);
}, 90000);
