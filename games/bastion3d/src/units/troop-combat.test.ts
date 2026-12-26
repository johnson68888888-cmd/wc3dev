// Full simulation steps, including real attack windups, missiles and the post-move impact pass.
import { expect, test } from 'vitest';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';
import { setUnitBoost } from './army-boost.ts';
import { P } from './proj-store.ts';
import { troopShield } from './troop-state.ts';
import { SOL, uSpawn } from './units.ts';

function target(x: number, z: number): number {
  const i = dummy(x, z, ZTYPE.walker);
  Z.stun[i] = Z.stunFull[i] = 30;
  return i;
}

test('a real melee hit snapshots the whole warning and keeps it through growth, removal and load', () => {
  freshGame(true);
  openGround(0, 11, 9);
  const s = uSpawn('guardsman', 0, 10);
  command({ t: 'halt', kind: 'hold', ids: [s.id] });
  target(0, 11.25);
  const inside = target(-4.4, 10);
  const outside = target(4.6, 10);
  const action = {
    type: 'burst',
    center: 'self',
    radius: 2.4,
    points: 250,
    targets: 8,
    contact: true,
    delay: 1.4,
  } as const;
  setUnitBoost('guardsman', {
    size: 0.5,
    skillRadius: 0.25,
    growthSize: 0.1,
    growthPeriod: 0.4,
    growthLimit: 3,
    growthHold: 3,
    rules: [{ id: 1, on: 'hit', cooldown: 4, action }],
  });
  expect(runSim(3, () => !!s.battle?.stacks)).toBe(true);
  expect(s.def.boost?.size).toBeCloseTo(0.6);
  expect(G.troopWar.queue[0]).toMatchObject({ radius: 4.5, x: 0, z: 10 });
  const save = saveGame();
  const before = stateHash();
  const play = () => {
    setUnitBoost('guardsman');
    let rings = 0;
    runSim(3, undefined, () => {
      for (let k = 0; k < EV.n; k++)
        if (EV.kind[k] === E.troopBurst) {
          expect(EV.v[k]).toBe(4.5);
          rings++;
        }
    });
    expect(rings).toBe(1);
    expect(Z.mhp[inside] - Z.hp[inside]).toBe(250);
    expect(Z.mhp[outside] - Z.hp[outside]).toBe(0);
    return stateHash();
  };
  const after = play();
  loadGame(save);
  expect(stateHash()).toBe(before);
  expect(SOL[s.slot].def.boost?.size).toBeCloseTo(0.6);
  expect(play()).toBe(after);
});

test('real arrows advance one personal counter per landed shot, never for chain victims or windups', () => {
  freshGame(true);
  openGround(0, 11, 9);
  setUnitBoost('ranger', {
    rules: [
      { id: 9, on: 'hit', every: 2, limit: 1, action: { type: 'chain', points: 30, radius: 3, targets: 3 } },
      { id: 10, on: 'hit', every: 3, limit: 1, action: { type: 'shield', points: 40, seconds: 5 } },
    ],
  });
  const s = uSpawn('ranger', 0, 7);
  command({ t: 'halt', kind: 'hold', ids: [s.id] });
  const primary = target(0, 16);
  const second = target(2.5, 16);
  const third = target(5, 16);
  expect(runSim(3, () => P.n > 0)).toBe(true);
  expect(s.battle).toBeNull();
  expect(runSim(3, () => Z.hp[primary] < Z.mhp[primary])).toBe(true);
  expect(s.battle?.clocks[0].count).toBe(1);
  expect(runSim(3, () => P.n > 0)).toBe(true);
  const save = saveGame();
  const watch = () => {
    const a = SOL[s.slot];
    expect(runSim(2, () => Z.hp[second] < Z.mhp[second])).toBe(true);
    expect(Z.mhp[third] - Z.hp[third]).toBeGreaterThan(0);
    expect(a.battle?.clocks[1].count).toBe(2);
    expect(troopShield(a)).toBe(0);
    expect(runSim(3, () => troopShield(a) > 0)).toBe(true);
    expect(troopShield(a)).toBe(40);
    return stateHash();
  };
  const after = watch();
  loadGame(save);
  expect(watch()).toBe(after);
});
