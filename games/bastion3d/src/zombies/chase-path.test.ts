// Reproduce a camp guard staring across a pond instead of running around it to a stationary soldier.
import { expect, test } from 'vitest';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { CAMP_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { computeFlow, flowGridEdited } from '../world/flow.ts';
import { blockedAt, CELL, cellIdx, gBlock, LAYOUT } from '../world/grid.ts';
import { Z, zIndex, zSpawn, zWake } from './zombies.ts';

test.each([CELL.water, CELL.site, CELL.cliff, CELL.tree])(
  'a guard chases around obstacle %i without entering it',
  (block) => {
    freshGame(true);
    const x = 1.5;
    const z = 9.5;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -3; dz <= 3; dz++) gBlock[cellIdx(x + dx, z + dz)] = block;
    LAYOUT.ver++;
    flowGridEdited();
    computeFlow();
    Object.assign(G.camps[0], { x: x + 4, z, tier: 0 });
    const victim = uSpawn('guardsman', x - 4, z);
    command({ t: 'halt', kind: 'hold', ids: [victim.id] });
    const i = zSpawn(ZTYPE.walker, x + 4, z, false);
    Z.hp[i] = Z.mhp[i] = 5000;
    Z.camp[i] = 1;
    Z.f[i] = CAMP_F;
    zIndex();
    zWake(i);
    const hp = victim.hp;
    let bend = 0;
    const sample = () => {
      expect(blockedAt(Z.x[i], Z.z[i])).toBe(false);
      bend = Math.max(bend, Math.abs(Z.z[i] - z));
    };
    runSim(2, undefined, sample);
    const save = saveGame();
    const finish = () => {
      bend = 0;
      runSim(10, undefined, sample);
      expect(Z.n).toBe(1);
      expect(bend).toBeGreaterThan(3.5);
      expect(Z.x[i]).toBeLessThan(x - 1.5);
      return stateHash();
    };
    const hash = finish();
    expect(victim.hp).toBeLessThan(hp);
    loadGame(save);
    expect(finish()).toBe(hash);
  },
);
