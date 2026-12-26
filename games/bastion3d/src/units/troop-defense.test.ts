// Shield and health order, fatal prevention, block, reflection and death transfers.
import { expect, test, vi } from 'vitest';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame, openGround } from '../dev/test-fixtures.ts';
import { HUMAN, SUPPORT_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { mend } from './ailments.ts';
import { setUnitBoost } from './army-boost.ts';
import { GUEST } from './guest.ts';
import { solIndex } from './soldier-grid.ts';
import { shotDmg } from './stat-mods.ts';
import { troopBlows } from './troop-blows.ts';
import { grantShield, troopShield } from './troop-state.ts';
import { uDamage, uSpawn } from './units.ts';

test('excess healing has its own cap and expiry. A swap or a weak barrier cannot refill it', () => {
  freshGame(true);
  const s = uSpawn('guardsman', 0, 5);
  const data = { overheal: 0.5, shieldCap: 0.25, shieldTime: 4, healing: 0.5 };
  setUnitBoost('guardsman', data);
  s.hp -= 10;
  expect(mend(s, 20)).toBe(10);
  expect(troopShield(s)).toBe(10);
  expect(mend(s, 4)).toBe(0);
  expect(troopShield(s)).toBe(13);
  mend(s, 1e4);
  expect(troopShield(s)).toBe(s.def.hp / 4);
  setUnitBoost('guardsman', data);
  uDamage(s, 5, 'chaos', -1, true);
  const held = troopShield(s);
  expect(held).toBe(s.def.hp / 4 - 5);
  G.time += 1;
  grantShield(s, held - 1, 30);
  setUnitBoost('guardsman');
  expect(troopShield(s)).toBe(held);
  G.time += 3;
  expect(troopShield(s)).toBe(0);
  expect(s.hp).toBe(s.def.hp);
  grantShield(s, 1e6, 5);
  expect(troopShield(s)).toBe(s.def.hp);
  grantShield(s, 1e6, 1);
  G.time += 2;
  expect(troopShield(s)).toBe(s.def.hp);
});

test('armour precedes reduction and block, then a shield; reflect only the life lost to the actual attacker', () => {
  freshGame(true);
  const a = uSpawn('guardsman', 0, 5, SUPPORT_F);
  const s = uSpawn('guardsman', 0, 5);
  const i = zSpawn(ZTYPE.walker, 0, 6);
  setUnitBoost('guardsman', {
    block: 1,
    blockCut: 0.5,
    reduction: 0.2,
    reflect: 0.5,
    rules: [
      { id: 1, on: 'block', action: { type: 'burst', center: 'front', points: 2, radius: 2, targets: 1 } },
      { id: 2, on: 'break', action: { type: 'shield', points: 6, seconds: 5 }, limit: 1 },
    ],
  });
  uDamage(a, 40, 'normal', Z.f[i], false, i);
  const normal = a.def.hp - a.hp;
  const expected = normal * 0.8 * 0.5 - 3;
  grantShield(s, 3, 4);
  uDamage(s, 40, 'normal', Z.f[i], false, i);
  expect(s.def.hp - s.hp).toBeCloseTo(expected);
  expect(troopShield(s)).toBe(6);
  expect(G.troopWar.queue.map((p) => p.type)).toEqual(['burst', 'reflect']);
  expect(G.troopWar.queue[0]).toMatchObject({ x: 0, z: 7, radius: 2 });
  expect(G.troopWar.queue[1].dmg).toBeCloseTo(expected / 2);
  troopBlows();
  expect(Z.hp[i]).toBeLessThan(Z.mhp[i] - expected / 2);
  expect(G.troopWar.queue).toEqual([]);
  const before = s.hp;
  uDamage(s, 10, 'chaos', Z.f[i], true);
  expect(s.hp).toBeCloseTo(before - 4);
  expect(troopShield(s)).toBe(0);
  expect(G.troopWar.queue).toHaveLength(0);
});

test('lost health crosses the low line once. A fatal hit can leave 1 hp; no ward drains during immunity', () => {
  freshGame(true);
  const s = uSpawn('ranger', 0, 5);
  setUnitBoost('ranger', {
    rules: [
      { id: 1, on: 'low', below: 0.3, limit: 1, action: { type: 'shield', points: 50, seconds: 3 } },
      { id: 2, on: 'fatal', limit: 1, action: { type: 'survive', seconds: 1 } },
    ],
  });
  const total = s.hp;
  uDamage(s, total * 0.71, 'chaos', -1, true);
  expect(s.hp).toBeCloseTo(total * 0.29);
  expect(troopShield(s)).toBe(Math.min(50, total));
  G.time += 3;
  mend(s, total);
  uDamage(s, total * 0.71, 'chaos', -1, true);
  expect(troopShield(s)).toBe(0);
  uDamage(s, 1e4, 'chaos', -1, true);
  expect(s.hp).toBe(1);
  expect(s.alive).toBe(true);
  const ward = vi.spyOn(GUEST.rules, 'ward');
  try {
    G.time += 0.95;
    uDamage(s, 99, 'chaos', -1, true);
    expect(ward).not.toHaveBeenCalled();
    expect(s.hp).toBe(1);
  } finally {
    ward.mockRestore();
  }
  G.time += 0.05;
  uDamage(s, 3, 'chaos', -1, true);
  expect(s.alive).toBe(false);
  expect(s.dying).toBe(true);
});

test('full blocks never count as hurt, expiry never breaks a shield and secondaries cannot recurse', () => {
  freshGame(true);
  const s = uSpawn('ranger', 0, 5);
  const i = zSpawn(ZTYPE.walker, 0, 6);
  const action = { type: 'burst' as const, center: 'self' as const, radius: 3, points: 2, targets: 3 };
  setUnitBoost('ranger', {
    block: 1,
    blockCut: 1,
    reflect: 1,
    rules: [
      { id: 1, on: 'block', action },
      { id: 2, on: 'break', action },
      { id: 3, on: 'hurt', action },
    ],
  });
  grantShield(s, 10, 1);
  G.time += 1;
  uDamage(s, 50, 'normal', Z.f[i], false, i);
  expect(s.hp).toBe(s.def.hp);
  expect(G.troopWar.queue).toHaveLength(1);
  troopBlows();
  expect(G.troopWar.queue).toHaveLength(0);
  expect(s.battle?.clocks).toHaveLength(0);
  uDamage(s, 5, 'normal', Z.f[i]);
  expect(s.hp).toBeLessThan(s.def.hp);
  expect(G.troopWar.queue.map((p) => p.type)).toEqual(['burst']);
});

test('a death passes strength to the nearest eligible comrade only, by stable identity; no stacking on ties', () => {
  freshGame(true);
  openGround(0, 8, 10);
  setUnitBoost('guardsman', {
    rules: [{ id: 3, on: 'death', action: { type: 'inherit', radius: 4, dmg: 0.25, seconds: 5 } }],
  });
  const s = uSpawn('guardsman', 0, 8);
  const hero = uSpawn('hero', 0, 9);
  const friend = uSpawn('guardsman', 0, 9, SUPPORT_F);
  const first = uSpawn('ranger', 2, 8, HUMAN);
  const other = uSpawn('sniper', -2, 8);
  solIndex();
  const base = shotDmg(first, first.def.dmg);
  uDamage(s, 1e4, 'chaos', -1, true);
  uDamage(s, 10, 'normal');
  expect(G.troopWar.queue).toHaveLength(1);
  troopBlows();
  expect(shotDmg(first, first.def.dmg)).toBeCloseTo(base * 1.25);
  expect([hero.battle, friend.battle, other.battle]).toEqual([null, null, null]);
  G.time += 5;
  expect(shotDmg(first, first.def.dmg)).toBe(base);
});
