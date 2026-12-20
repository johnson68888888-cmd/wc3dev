// Right-click pursuit follows one living target through a moving pack. Terrain still requires a detour.
import { afterEach, expect, test } from 'vitest';
import { HEROES } from '../data/hero.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { computeFlow, flowGridEdited } from '../world/flow.ts';
import { blockedAt, CELL, cellIdx, gBlock, LAYOUT } from '../world/grid.ts';
import { Z, zId, zIndex, zSpawn } from '../zombies/zombies.ts';
import { solIndex } from './soldier-grid.ts';
import { SOL, type Soldier } from './units.ts';

// newGame reuses the terrain when the next match has the same map spec.
const edited = new Map<number, number>();
function obstacle(x: number, z: number, block: number): void {
  const c = cellIdx(x, z);
  edited.set(c, gBlock[c]);
  gBlock[c] = block;
}
afterEach(() => {
  if (!edited.size) return;
  for (const [c, old] of edited) gBlock[c] = old;
  edited.clear();
  LAYOUT.ver++;
  flowGridEdited();
});

function ready(): Soldier {
  const { hero } = withHero(HEROES.lichking.unit);
  for (const s of SOL) if (s !== hero) s.alive = false;
  hero.x = -5.5;
  hero.z = 12.5;
  solIndex();
  return hero;
}
function order(s: Soldier, x: number, z: number): number {
  const i = zSpawn(ZTYPE.fat, x, z);
  Z.stun[i] = 12;
  zIndex();
  expect(command({ t: 'attack', ids: [s.id], zid: zId(i) })).toBe('');
  return i;
}

test('moves with a sidestep smaller than the path search threshold', () => {
  const s = ready();
  const i = order(s, s.x + 7, s.z);
  runSim(0.2);
  const before = s.z;
  Z.z[i] += 1.65;
  runSim(0.45);
  expect(s.z - before).toBeGreaterThan(0.24);
  expect(runSim(4, () => Z.hp[i] < Z.mhp[i])).toBe(true);
});

test('a named target gets the first blow without circling a dense pack', () => {
  const s = ready();
  const lane = s.z;
  for (let dx = 1; dx <= 6; dx++)
    for (let dz = -2; dz <= 2; dz++) {
      const j = zSpawn(ZTYPE.walker, s.x + dx, lane + dz * 0.76 + 0.14);
      Z.stun[j] = 12;
    }
  const i = order(s, s.x + 7, lane);
  let bend = 0;
  const hit = runSim(
    4,
    () => Z.hp[i] < Z.mhp[i],
    () => {
      bend = Math.max(bend, Math.abs(s.z - lane));
    },
  );
  expect(hit).toBe(true);
  expect(bend).toBeLessThan(0.7);
  for (let j = 0; j < i; j++) expect(Z.hp[j]).toBe(Z.mhp[j]);
});

test.each([CELL.water, CELL.tree, CELL.site, CELL.cliff])('takes an actual detour around obstacle %d', (block) => {
  const s = ready();
  const x = s.x + 4;
  const z = s.z;
  for (let j = -2; j <= 2; j++) for (let k = 0; k < 2; k++) obstacle(x + k, z + j, block);
  LAYOUT.ver++;
  flowGridEdited();
  computeFlow();
  const i = order(s, s.x + 9, z);
  let bend = 0;
  const hit = runSim(
    8,
    () => Z.hp[i] < Z.mhp[i],
    () => {
      expect(blockedAt(s.x, s.z)).toBe(false);
      bend = Math.max(bend, Math.abs(s.z - z));
    },
  );
  expect(bend).toBeGreaterThan(2.5);
  expect(hit).toBe(true);
});

test('a single tree blocks a named melee strike even inside weapon reach', () => {
  const s = ready();
  const z = s.z;
  obstacle(s.x + 1, z, CELL.tree);
  LAYOUT.ver++;
  flowGridEdited();
  computeFlow();
  const i = order(s, s.x + 2, z);
  runSim(0.1);
  expect(s.path?.length).toBeGreaterThan(0);
  expect(runSim(5, () => Z.hp[i] < Z.mhp[i])).toBe(true);
  expect(Math.abs(s.z - z)).toBeGreaterThan(0.5);
});

test('right-clicking into an advancing wave keeps the target as the pack moves', () => {
  const s = ready();
  const lane = s.z;
  for (let dx = 1; dx <= 5; dx++)
    for (let dz = -2; dz <= 2; dz++) zSpawn(ZTYPE.walker, s.x + dx, lane + dz * 0.85 + 0.1, true, 4);
  const i = order(s, s.x + 7, lane);
  Z.stun[i] = 0;
  const start = Z.x[i];
  expect(runSim(5, () => Z.hp[i] < Z.mhp[i])).toBe(true);
  expect(Z.x[i]).toBeLessThan(start);
  expect(Math.abs(s.z - lane)).toBeLessThan(1);
});
