// Tactical target selection and the actual King's cooldowns, phase gates and visibility.

import { expect, test } from 'vitest';
import { bossStep } from '../boss/boss.ts';
import { BOSS } from '../boss/boss-state.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { BOSS_DEF as D, BOSS_PHASE as P, ZRANK, ZTYPE } from '../data/zombies.ts';
import { openGround } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { Z, zId, zIndex, zSpawn } from '../zombies/zombies.ts';
import { kingChoice } from './horde-king.ts';
import { horde } from './horde-state.ts';

const x = 36;
const d = P.chargeMin + 2;
const dt = 1 / SIM_HZ;
function king(diff: number = HORDE.autoFrom): number {
  newGame(diff, 5, DEFAULT_MAP, { ...DEFAULT_RULES, horde: diff < HORDE.autoFrom ? 'off' : 'auto' });
  Z.n = SOL.length = 0;
  openGround(x, 0, HORDE.see);
  const i = zSpawn(ZTYPE.boss, x, 0);
  G.bossId = zId(i);
  BOSS.act = 'walk';
  BOSS.phase = 2;
  BOSS.chargeCd = 0;
  zIndex();
  return i;
}

test('charge takes a formation over an earlier solitary soldier and obeys cooldown', () => {
  const i = king();
  uSpawn('ranger', x, d);
  uSpawn('ranger', x + d, 0);
  uSpawn('ranger', x + d, 0.5);
  BOSS.chargeCd = 1;
  bossStep(i, dt);
  expect(BOSS.chargeT).toBe(0);
  BOSS.chargeCd = 0;
  bossStep(i, dt);
  expect(BOSS.chargeT).toBe(P.chargeDur);
  expect(BOSS.chargeCd).toBe(P.chargeCd);
  expect(Z.yaw[i]).toBeCloseTo(Math.PI / 2, 1);
  const hash = stateHash();
  Z.yaw[i] = 0;
  expect(stateHash()).not.toBe(hash);
});

test('wall strength and density matter, allied structures and hidden heroes do not', () => {
  const i = king();
  const h = horde();
  if (!h) throw Error();
  placeBuilding('nest', x + 2, 0, true);
  uSpawn('hero', x + 2, 0);
  G.hero.st.windwalk = 2;
  expect(kingChoice(i, h).skill).toBe('walk');
  placeBuilding('wall', x, d, true);
  placeBuilding('swall', x + d, 0, true);
  expect(kingChoice(i, h).x).toBeGreaterThan(x);
  G.hero.st.windwalk = 0;
  BOSS.chargeCd = 2;
  expect(kingChoice(i, h).skill).toBe('attack');
});

test('hard only charges a distant building whose centre was seen', () => {
  const i = king();
  const h = horde();
  if (!h) throw Error();
  const cc = BLD[0];
  Z.x[i] = cc.x + HORDE.see + 0.25;
  Z.z[i] = cc.z;
  h.seen[cc.id] = 0;
  expect(kingChoice(i, h).skill).toBe('walk');
  h.seen[cc.id] = 1;
  expect(kingChoice(i, h).skill).toBe('charge');
});

test('a ready roar waits for sleepers and beats an isolated charge when several can wake', () => {
  const i = king();
  BOSS.roarT = D.roarEvery;
  bossStep(i, dt);
  expect(BOSS.act).toBe('walk');
  uSpawn('ranger', x + d, 0);
  for (let k = 0; k < 4; k++) zSpawn(ZTYPE.walker, x - k, 1, false);
  zIndex();
  bossStep(i, dt);
  expect(BOSS.act).toBe('roar');
  for (let t = 0; t < D.roarAt + dt; t += dt) bossStep(i, dt);
  expect(Z.wakeT[1]).toBeGreaterThan(0);
});

test('phase two holds one summon until contact and carries the decision through load', () => {
  const i = king();
  BOSS.phase = 1;
  Z.hp[i] = Z.mhp[i] * (P.p2Hp - 0.01);
  bossStep(i, dt);
  expect(horde()?.summon).toBe(true);
  expect(Z.n).toBe(1);
  const save = saveGame();
  const fight = () => {
    uSpawn('ranger', x + d, 0);
    bossStep(i, dt);
    expect(horde()?.summon).toBe(false);
    expect(Z.n).toBe(1 + P.p2Guards);
    expect(Z.rank[1]).toBe(ZRANK.elite);
    return stateHash();
  };
  const hash = fight();
  loadGame(save);
  expect(fight()).toBe(hash);
});

test('nova waits for targets and resets only on use', () => {
  const i = king(HORDE.fullFrom);
  BOSS.phase = 3;
  BOSS.novaCd = 0;
  bossStep(i, dt);
  expect(BOSS.novaCd).toBeLessThanOrEqual(0);
  const s = uSpawn('ranger', x + P.novaR / 2, 0);
  const hp = s.hp;
  bossStep(i, dt);
  expect(s.hp).toBeLessThan(hp);
  expect(BOSS.novaCd).toBe(P.novaCd);
});

test.each([0.6, 1])('fixed difficulty %s keeps first-target charge', (diff) => {
  const i = king(diff);
  uSpawn('ranger', x, d);
  uSpawn('ranger', x + d, 0);
  uSpawn('ranger', x + d, 0.5);
  bossStep(i, dt);
  expect(Z.yaw[i]).toBeCloseTo(0);
  expect(BOSS.chargeT).toBe(P.chargeDur);
});
