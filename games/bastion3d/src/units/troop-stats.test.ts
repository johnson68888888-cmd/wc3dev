// Opt-in loadouts. Flat points precede fractions, then independent factors and caps. No change at zero.
import { expect, test } from 'vitest';
import { STAT_CAP } from '../data/affixes.ts';
import { TROOP_LIMIT } from '../data/army-rules.ts';
import { HOST_AILMENT } from '../data/host-blows.ts';
import { bodyScale, troopCooldown, troopRadius, type UnitBoost } from '../data/unit-boost.ts';
import { RANKS, UDEF } from '../data/units.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { stateHash } from '../save/state-hash.ts';
import { HUMAN, SUPPORT_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { bindSoldier, dazeSoldier, drainedSpeed, shoveSoldier } from './ailments.ts';
import { setUnitBoost } from './army-boost.ts';
import { critChance, critMulOf } from './combat-stats.ts';
import { rankPromote, veteranDef } from './soldier-rank.ts';
import { soldierRate } from './stat-mods.ts';
import { engageTroop, growthStep } from './troop-defense.ts';
import { uSpawn } from './units.ts';

test('merge the last copy of a source once, in id order; preserve a complete aura and the original wound', () => {
  freshGame(true);
  const s = uSpawn('guardsman', 0, 5);
  const friend = uSpawn('guardsman', 0, 6, SUPPORT_F);
  const base = s.def;
  s.hp *= 0.25;
  const first = {
    id: 1,
    add: { hp: 0.1, dmg: 0.2, flatDmg: 4, auraHaste: 0.06, auraRadius: 12 },
    multiply: { hp: 0.1, dmg: 0.2 },
  };
  const second = {
    id: 2,
    add: { flatHp: 20, dmg: 0.25, hp: 0.2, auraHaste: 0.08, auraRadius: 4 },
    multiply: { hp: 0.05, dmg: 0.3 },
  };
  setUnitBoost('guardsman', [{ id: 1, add: { hp: 5 } }, second, first]);
  expect(s.def.dmg).toBeCloseTo((base.dmg + 4) * 1.45 * 1.2 * 1.3);
  expect(s.def.hp).toBe(Math.round((base.hp + 20) * 1.3 * 1.1 * 1.05));
  expect(s.hp).toBeCloseTo(s.def.hp / 4);
  expect(s.def.boost?.auraHaste).toBe(0.08);
  expect(s.def.boost?.auraRadius).toBe(4);
  expect(friend.def).toBe(base);
  const hash = stateHash();
  setUnitBoost('guardsman', [first, second]);
  expect(stateHash()).toBe(hash);
  expect(uSpawn('guardsman', 1, 5).def).toBe(s.def);
  setUnitBoost('guardsman', []);
  expect(s.def).toBe(base);
  expect(s.hp).toBeCloseTo(base.hp / 4);
});

test('contact radius, spell radius, attack cycle and personal skill clock use independent caps', () => {
  freshGame(true);
  const s = uSpawn('hammer-guard', 0, 5);
  const rate = soldierRate(s);
  const base = s.def;
  setUnitBoost('hammer-guard', {
    size: 0.5,
    skillRadius: 0.4,
    skillHaste: 4,
    crit: 3,
    critMul: 0.5,
    spd: 4,
    tenacity: 5,
  });
  expect(soldierRate(s)).toBe(rate);
  expect(s.def.spd).toBe(base.spd * 2);
  expect(critChance(s.def, s)).toBe(STAT_CAP.crit);
  expect(critMulOf(s, STAT_CAP.crit)).toBe((base.critMul ?? 2) + 0.5);
  expect(troopCooldown(s.def, 10)).toBe(5);
  expect(troopRadius(s.def, 3, true)).toBeCloseTo(6.3);
  expect(troopRadius(s.def, 3)).toBeCloseTo(4.2);
  expect(troopRadius(s.def, 20, true)).toBe(TROOP_LIMIT.radius);
  expect(s.def.range).toBeCloseTo(base.range * 1.5);
  setUnitBoost('hammer-guard', { haste: 4, size: 3 });
  expect(soldierRate(s)).toBeCloseTo(rate / 3);
  expect(bodyScale(s.def)).toBe(2);
  expect(troopCooldown(s.def, 10)).toBe(10);
});

test('body size leaves weight alone; control duration and the size of the slow are distinct', () => {
  freshGame(true);
  const s = uSpawn('guardsman', 0, 5);
  shoveSoldier(s, 1, 0, 5);
  const speed = s.shoveX;
  setUnitBoost('guardsman', { size: 0.8 });
  shoveSoldier(s, 1, 0, 5);
  expect(s.shoveX).toBe(speed);
  setUnitBoost('guardsman', { weight: 1, tenacity: 7, slowResist: 0.25 });
  shoveSoldier(s, 1, 0, 5);
  expect(s.shoveX).toBeCloseTo(speed * 2 ** -0.3);
  dazeSoldier(s, 5);
  bindSoldier(s, 3);
  expect(s.daze).toBeCloseTo(1);
  expect(s.bind).toBeCloseTo(0.6);
  expect(drainedSpeed(s)).toBeCloseTo(1 - (1 - HOST_AILMENT.bind) * 0.75);
  expect(s.battle).toBeNull();
});

test('combat growth uses one row per stack and rank, resets exactly at timeout, and never compounds', () => {
  freshGame(true);
  setUnitBoost('guardsman', { growthLimit: 3, growthSize: 0.1, growthDmg: 0.2, growthPeriod: 1, growthHold: 4 });
  const s = uSpawn('guardsman', 0, 5, HUMAN);
  const next = uSpawn('guardsman', 1, 5);
  const start = s.def;
  engageTroop(s);
  G.time += 0.99;
  growthStep(s);
  expect(s.def).toBe(start);
  G.time += 0.01;
  growthStep(s);
  const one = s.def;
  expect(bodyScale(one)).toBeCloseTo(1.1);
  expect(one.dmg).toBeCloseTo(start.dmg * 1.2);
  expect(next.def).toBe(start);
  engageTroop(next);
  G.time += 1;
  growthStep(next);
  expect(next.def).toBe(one);
  G.time += 1.95;
  growthStep(s);
  expect(bodyScale(s.def)).toBeCloseTo(1.3);
  engageTroop(s);
  s.kills = RANKS[0].kills;
  rankPromote(s);
  const ranked = veteranDef(UDEF.guardsman, 1);
  expect(s.def.dmg).toBeCloseTo(ranked.dmg * 1.6);
  G.time += 3;
  growthStep(s);
  expect(s.battle?.stacks).toBe(3);
  G.time += 1;
  growthStep(s);
  expect(s.def.dmg).toBe(ranked.dmg);
  expect(bodyScale(s.def)).toBe(1);
  setUnitBoost('guardsman');
  expect(s.def).toBe(ranked);
});

test('invalid combinations fail atomically; changing the input after equip cannot rewrite a rule', () => {
  freshGame(true);
  const s = uSpawn('ranger', 0, 5);
  const action = { type: 'shield' as const, points: 9, seconds: 1 };
  const rule = { id: 4, on: 'hurt' as const, action };
  setUnitBoost('ranger', { rules: [rule] });
  const hash = stateHash();
  action.points = 33;
  expect(s.def.boost?.rules?.[0]?.action).toMatchObject({ points: 9 });
  const invalid: UnitBoost[] = [
    { size: 1 },
    { leech: -1 },
    { flatDmg: Number.NaN },
    { auraHaste: 0.2 },
    { block: 1 },
    { overheal: 0.1 },
    { growthLimit: 11, growthPeriod: 1, growthHold: 2, growthDmg: 1 },
    { rules: [rule, rule] },
    { rules: [{ ...rule, every: 1.2 }] },
    { rules: [{ ...rule, on: 'fatal' }] },
    { rules: [{ ...rule, on: 'low', below: 1 }] },
    { rules: [{ ...rule, action: { type: 'burst', center: 'victim', points: 1, radius: 1, targets: 1 } }] },
    {
      rules: [{ ...rule, on: 'hit', action: { type: 'chain', points: 1, radius: 2, targets: TROOP_LIMIT.jumps + 1 } }],
    },
  ];
  for (const b of invalid) expect(() => setUnitBoost('ranger', b)).toThrow();
  expect(() => setUnitBoost('ranger', [{ id: 1, multiply: { hp: Number.POSITIVE_INFINITY } }])).toThrow();
  expect(stateHash()).toBe(hash);
});
