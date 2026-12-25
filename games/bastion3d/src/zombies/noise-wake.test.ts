// Noise: shots, impacts and hero casts wake dormant camp guards within noiseR × loudness; silent shots make none.
// shots don't.
import { hypot } from '@wc3dev/core';
import { expect, test, vi } from 'vitest';
import { NOISE_CARRY, NOISE_WIND } from '../data/noise-carry.ts';
import { SHOTS } from '../data/shots.ts';
import { SOLDIER } from '../data/units.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { castEvent } from '../heroes/hero-area.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { fireProj, P, type ProjOpts } from '../units/projectiles.ts';
import { noiseAt, noiseClear } from './noise.ts';
import { Z, ZSTATE, zRemove } from './zombies.ts';

const wind = { dir: 0, amp: 0 };
vi.mock('../weather/wind-sim.ts', () => ({ windAt: () => wind }));

const rows = (): number[] => [...Array(Z.n).keys()];
const awake = (): boolean => rows().some((i) => Z.state[i] !== ZSTATE.dormant);
/** Whether any guard wakes within 3 s (home guards with nobody to chase soon fall asleep again). */
const wakes = (): boolean => runSim(3, awake);
/** Fires a harmless shot: only its noise counts, so its flight is dropped. */
function shot(x: number, z: number, o: ProjOpts): void {
  fireProj(x, 1, z, 0, 0, 'pierce', o);
  P.clear();
}

/** The first drawn camp: the packs of the map's neutral domain stand before it. */
const K = 5;
/** Only that camp's sleeping guards; returns a point west of the camp whose nearest guard is `dist` m away. */
function campAt(dist: number): { x: number; z: number; far: number } {
  newGame(1);
  G.nextWave = 1e9;
  for (let i = Z.n - 1; i >= 0; i--) if (Z.camp[i] !== K + 1) zRemove(i);
  const xs = rows().map((i) => Z.x[i]);
  const z = Z.z[0];
  let x = Math.min(...xs) - dist;
  const dists = (): number[] => rows().map((i) => hypot(Z.x[i] - x, Z.z[i] - z));
  for (let k = 0; k < 3; k++) x -= dist - Math.min(...dists());
  return { x, z, far: Math.max(...dists()) };
}

test('a noise wakes the guards within noiseR; a farther one does not', () => {
  const R = ZOMBIE.noiseR;
  let c = campAt(R + 2);
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(false);
  c = campAt(R - 0.5);
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(true);
});

test('a louder shot reaches farther: a sniper shot wakes what an arrow does not', () => {
  const c = campAt(ZOMBIE.noiseR + 1);
  expect(c.far).toBeLessThan(ZOMBIE.noiseR * SOLDIER.sniperShot.noise);
  expect(SOLDIER.sniperShot.noise).toBeGreaterThan(SOLDIER.arrow.noise);
  shot(c.x, c.z, SOLDIER.arrow);
  expect(wakes()).toBe(false);
  shot(c.x, c.z, SOLDIER.sniperShot);
  expect(wakes()).toBe(true);
});

test('a ballista bolt and a hero cast are louder than an arrow', () => {
  expect(SHOTS.bolt.noise).toBeGreaterThan(SHOTS.arrow.noise);
  expect(ZOMBIE.noiseSkill).toBeGreaterThan(1);
  const c = campAt(ZOMBIE.noiseR + 2);
  castEvent('flare', c.x, c.z, 1);
  expect(wakes()).toBe(true);
});

test('a silent shot makes no noise', () => {
  const c = campAt(2);
  shot(c.x, c.z, { ...SHOTS.arrow, sound: false });
  expect(wakes()).toBe(false);
});

test('waking is staggered through wakeT and raises one camp alert with the count', () => {
  const c = campAt(2);
  const n = Z.n;
  noiseAt(c.x, c.z, 1);
  simStep(1 / SIM_HZ);
  const alerts = [...Array(EV.n).keys()].filter((k) => EV.kind[k] === E.noiseWake);
  expect(alerts.length).toBe(1);
  expect(EV.v[alerts[0]]).toBe(n);
  expect(EV.id[alerts[0]]).toBe(K);
  expect(rows().every((i) => Z.wakeT[i] > 0 || Z.state[i] !== ZSTATE.dormant)).toBe(true);
  EV.clear();
});

test('noises are forgotten once used: a second step makes no alert', () => {
  const c = campAt(2);
  noiseAt(c.x, c.z, 1);
  simStep(1 / SIM_HZ);
  EV.clear();
  simStep(1 / SIM_HZ);
  expect([...Array(EV.n).keys()].some((k) => EV.kind[k] === E.noiseWake)).toBe(false);
  EV.clear();
});

test('rain and snow muffle noise: a shot that wakes in clear day does not', () => {
  const R = ZOMBIE.noiseR;
  for (const w of ['rain', 'snow', 'fog'] as const) {
    const d = (R * (NOISE_CARRY[w] + 1)) / 2;
    let c = campAt(d);
    noiseAt(c.x, c.z, 1);
    expect(wakes()).toBe(true);
    c = campAt(d);
    G.map = { ...G.map, weather: w };
    noiseAt(c.x, c.z, 1);
    expect(wakes()).toBe(false);
  }
});

test('night air carries noise farther: a shot out of day range wakes at night', () => {
  const c = campAt((ZOMBIE.noiseR * (NOISE_CARRY.night + 1)) / 2);
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(false);
  const c2 = campAt((ZOMBIE.noiseR * (NOISE_CARRY.night + 1)) / 2);
  G.night = true;
  noiseAt(c2.x, c2.z, 1);
  expect(wakes()).toBe(true);
});

test('weather and night carry multiply', () => {
  const R = ZOMBIE.noiseR;
  const d = (R * (NOISE_CARRY.rain * NOISE_CARRY.night + 1)) / 2;
  const c = campAt(d);
  G.map = { ...G.map, weather: 'rain' };
  G.night = true;
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(false);
  expect(NOISE_CARRY.rain * NOISE_CARRY.night).toBeLessThan(1);
});

test('an impact noise wakes in its own step and a save/load in between changes nothing', () => {
  const c = campAt(4);
  // a stone lands on the camp's first guard within one step; its launch noise is dropped
  fireProj(c.x, 1, c.z, 0, 0, 'pierce', { spd: 1e6, splash: 0.5 });
  noiseClear();
  simStep(1 / SIM_HZ);
  expect(Z.wakeT[0]).toBeGreaterThan(0);
  const save = saveGame();
  simStep(1 / SIM_HZ);
  const hash = stateHash();
  loadGame(save);
  simStep(1 / SIM_HZ);
  expect(stateHash()).toBe(hash);
});

test('a load drops the noises pending in the game it replaces', () => {
  const c = campAt(ZOMBIE.noiseR - 0.5);
  const save = saveGame();
  noiseAt(c.x, c.z, 1);
  loadGame(save);
  expect(wakes()).toBe(false);
});

test('wind carries noise downwind: a guard past the base radius wakes downwind, not upwind', () => {
  const d = ZOMBIE.noiseR * (1 + NOISE_WIND.gain / 2);
  wind.amp = 1;
  // camps lie east of the noise, so dir 0 blows from the noise toward them
  wind.dir = 0;
  let c = campAt(d);
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(true);
  wind.dir = Math.PI;
  c = campAt(d);
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(false);
});

test('wind shrinks upwind reach, and a calm (amp 0) is the plain circle', () => {
  const d = ZOMBIE.noiseR * (1 - NOISE_WIND.gain / 2);
  wind.dir = Math.PI;
  wind.amp = 1;
  let c = campAt(d);
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(false);
  wind.amp = 0;
  c = campAt(d);
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(true);
  c = campAt(ZOMBIE.noiseR * (1 + NOISE_WIND.gain / 2));
  noiseAt(c.x, c.z, 1);
  expect(wakes()).toBe(false);
});
