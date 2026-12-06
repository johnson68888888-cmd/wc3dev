// Long seeded games under random commands (rejections allowed); the state must stay consistent all the way.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BLD } from './buildings.ts';
import { type Cmd, command } from './commands.ts';
import { BUILD_ORDER } from './data/buildings.ts';
import { EV } from './events.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { CELL, gBld, gBlock, HALF, NN } from './grid.ts';
import type { BuildingId } from './ids.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { SOL, UNIT_KEYS } from './units.ts';
import { Z, ZS, ZSTATE } from './zombies.ts';

type Rnd = () => number;
const pick = <T>(r: Rnd, list: readonly T[]): T => list[Math.floor(r() * list.length)];
const near = (r: Rnd, d: number): number => (r() * 2 - 1) * d;

/** Some command a player could send now: mostly building near the camp, sometimes anything else. */
function randomCmd(r: Rnd): Cmd {
  const live = BLD.filter((b) => b.alive);
  const b = live.length ? pick(r, live) : null;
  const u = r();
  if (u < 0.45) return { t: 'build', key: pick(r, BUILD_ORDER), x: near(r, 20), z: near(r, 20) };
  if (u < 0.6) {
    const ids = SOL.filter((s) => s.alive && r() < 0.5).map((s) => s.id);
    return { t: 'order', ids, x: near(r, 40), z: near(r, 40) };
  }
  if (u < 0.7 && b) return { t: 'train', id: b.id, unit: pick(r, UNIT_KEYS) };
  if (u < 0.78 && b) return { t: 'upgrade', id: b.id };
  if (u < 0.86 && b) return { t: 'repair', ids: [b.id] };
  if (u < 0.9 && b) return { t: 'rally', id: b.id, x: near(r, 30), z: near(r, 30) };
  if (u < 0.93 && b && b.def.key !== 'cc') return { t: 'demolish', id: b.id };
  if (u < 0.995) return { t: 'demolish', id: 9999 as BuildingId };
  return { t: 'callWave' };
}

function checkZombies(): void {
  const ids = new Set<number>();
  let live = 0;
  for (let i = 0; i < Z.n; i++) {
    expect(Number.isFinite(Z.x[i]) && Number.isFinite(Z.z[i]), `zombie ${i} position`).toBe(true);
    expect(Math.abs(Z.x[i]) <= HALF + 40 && Math.abs(Z.z[i]) <= HALF + 40, `zombie ${i} on the map`).toBe(true);
    expect(Z.hp[i] <= Z.mhp[i], `zombie ${i} hp`).toBe(true);
    if (Z.state[i] !== ZSTATE.dying) {
      live++;
      expect(Z.hp[i] > 0, `living zombie ${i} hp`).toBe(true);
    }
    ids.add(Z.id[i]);
  }
  expect(ids.size, 'zombie ids unique').toBe(Z.n);
  // ZS is counted in zUpdate; only projectiles act after it, and they only kill
  expect(live <= ZS.live, `${live} living, ZS.live ${ZS.live}`).toBe(true);
  expect(ZS.active + ZS.dormant, 'active + dormant').toBe(ZS.live);
  expect(
    ZS.byType.reduce((a, b) => a + b, 0),
    'byType sum',
  ).toBe(ZS.live);
}

function checkBuildingsAndGrid(): void {
  for (const b of BLD) {
    if (!b.alive) continue;
    expect(b.hp > 0 && b.hp <= b.mhp, `${b.def.key} ${b.id} hp ${b.hp}/${b.mhp}`).toBe(true);
    for (const c of b.cells) expect(gBld[c], `${b.def.key} ${b.id} owns its cells`).toBe(b.id);
  }
  for (let c = 0; c < NN; c++) {
    if (gBld[c] < 0) continue;
    expect(BLD[gBld[c]]?.alive, `cell ${c} points at a living building`).toBe(true);
    expect(gBlock[c], `cell ${c} is blocked`).toBe(CELL.building);
  }
}

function checkSoldiersAndStock(): void {
  for (const s of SOL) {
    if (!s.alive) continue;
    expect(Number.isFinite(s.x) && Number.isFinite(s.z), `soldier ${s.id} position`).toBe(true);
    expect(s.hp > 0, `soldier ${s.id} hp`).toBe(true);
  }
  expect(G.gold >= 0 && G.wood >= 0, `stock ${G.gold} / ${G.wood}`).toBe(true);
}

/** Plays up to `minutes` of game time, a random command every half second, checking every 2 s. */
function playRandom(seed: number, diff: number, minutes: number): void {
  newGame(diff, seed);
  const r = rng(seed * 7 + 1);
  const steps = minutes * 60 * SIM_HZ;
  for (let i = 0; i < steps && !G.over; i++) {
    if (i % (SIM_HZ / 2) === 0) command(randomCmd(r));
    simStep(1 / SIM_HZ);
    EV.clear();
    if (i % (SIM_HZ * 2) === 0) {
      checkZombies();
      checkBuildingsAndGrid();
      checkSoldiersAndStock();
    }
  }
  expect(BLD.length, 'the random player built something').toBeGreaterThan(10);
}

test('random commands keep the state consistent (easy, up to 8 minutes)', () => {
  playRandom(5, 0.6, 8);
}, 60_000);

test('random commands keep the state consistent (nightmare, up to 8 minutes)', () => {
  playRandom(6, 2.2, 8);
}, 60_000);
