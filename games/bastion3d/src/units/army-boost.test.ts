// Kind boosts across field combat, training, promotions, garrisons, overlapping auras and saving.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { TECH_MAX } from '../data/research.ts';
import { bodyScale, contactReach } from '../data/unit-boost.ts';
import { RANKS, UDEF, WINDUP } from '../data/units.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, freeNear, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { techArmorAdd, techHpMul } from '../meta/tech-bonuses.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN, SUPPORT_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { mend } from './ailments.ts';
import { armyAuraAt, armyAuraRate } from './army-aura.ts';
import { refreshSoldiers, setUnitBoost } from './army-boost.ts';
import { campHps } from './camp-heal.ts';
import { beginAttack, meleeContact } from './melee.ts';
import { solIndex } from './soldier-grid.ts';
import { rankedDef, rankPromote, veteranDef } from './soldier-rank.ts';
import {
  armorBreakdown,
  atkBreakdown,
  rangeBreakdown,
  rateBreakdown,
  regenBreakdown,
  spdBreakdown,
} from './stat-breakdown.ts';
import { shotDmg, soldierRange, soldierRate } from './stat-mods.ts';
import { SOL, soldierArmor, uSpawn } from './units.ts';

const growth = { size: 0.4, hp: 0.08 };
const banner = { auraRadius: 6, auraHaste: 0.06 };

test('size links weapon contact to the relative increase alone, with no changes to movement, sight or taunt', () => {
  freshGame(true);
  const s = uSpawn('guardsman', ...freeNear(0, 7));
  const base = s.def;
  const reach = soldierRange(s);
  const i = zSpawn(ZTYPE.walker, s.x + reach * 1.2 + ZT[ZTYPE.walker].rad, s.z);
  expect(meleeContact(s, i, reach)).toBe(false);
  setUnitBoost('guardsman', growth);
  expect(bodyScale(s.def)).toBeCloseTo(1.4);
  expect(s.def.sc).toBeCloseTo(base.sc * 1.4);
  expect(soldierRange(s)).toBeCloseTo(reach * 1.4);
  expect(contactReach(s.def, 2.5)).toBeCloseTo(3.5);
  expect(meleeContact(s, i, soldierRange(s))).toBe(true);
  Z.x[i] = s.x + reach * 1.41 + ZT[ZTYPE.walker].rad;
  expect(meleeContact(s, i, soldierRange(s))).toBe(false);
  for (const k of ['taunt', 'sight', 'spd', 'pop', 'rate', 'dmg'] as const) expect(s.def[k]).toBe(base[k]);
  expect(rangeBreakdown(s).final).toBe(soldierRange(s));
  expect(UDEF.guardsman).toBe(base);
});

test('training, repeated changes and removal preserve wounds and cooldowns and isolate a kind and a faction', () => {
  freshGame(true);
  const b = placeBuilding('barracks', ...findSpot('barracks'), true);
  const s = uSpawn('guardsman', ...freeNear(0, 7));
  const other = uSpawn('guardsman', 5, 6, SUPPORT_F);
  const ally = uSpawn('ranger', 3, 6);
  s.hp = s.def.hp * 0.37;
  const oldHp = s.hp;
  const cd = s.cd;
  for (let k = 0; k < 5; k++) {
    setUnitBoost('guardsman', growth);
    expect(s.hp / s.def.hp).toBeCloseTo(0.37);
    expect(s.def.sc).toBeCloseTo(UDEF.guardsman.sc * 1.4);
    setUnitBoost('guardsman');
    expect(s.hp).toBeCloseTo(oldHp);
    expect(s.cd).toBe(cd);
    expect(s.def).toBe(UDEF.guardsman);
  }
  setUnitBoost('guardsman', growth);
  expect(other.def).toBe(UDEF.guardsman);
  expect(ally.def).toBe(UDEF.ranger);
  expect(command({ t: 'train', id: b.id, unit: 'guardsman' })).toBe('');
  runSim(UDEF.guardsman.bt + 0.5);
  const recruit = SOL.find((u) => u.alive && u.def.key === 'guardsman' && u.f === HUMAN && u !== s);
  expect(recruit?.def).toBe(s.def);
  expect(recruit?.hp).toBe(s.def.hp);
  freshGame(true);
  expect(uSpawn('guardsman', 0, 5).def).toBe(UDEF.guardsman);
});

test('a promoted hammer guard uses the same boosted numbers for wind-up, hits, healing and panel', () => {
  freshGame(true);
  const s = uSpawn('hammer-guard', 2, 6, HUMAN);
  const base = s.def;
  const bonus = { ...growth, armor: 2, dmg: 0.2, spd: 0.05, haste: 0.25, healing: 0.1 };
  setUnitBoost('hammer-guard', bonus);
  s.kills = RANKS[0].kills;
  rankPromote(s);
  const veteran = veteranDef(base, 1);
  expect(s.def.hp).toBe(Math.round(veteran.hp * 1.08));
  expect(s.def.dmg).toBeCloseTo(veteran.dmg * 1.2);
  expect(s.def.range).toBeCloseTo(base.range * 1.4);
  expect(s.def.spd).toBeCloseTo(base.spd * 1.05);
  expect(s.def.armor).toBe((base.armor ?? 0) + 2);
  expect(soldierRate(s)).toBeCloseTo(base.rate / 1.25);
  s.cd = 0;
  beginAttack(s);
  expect(s.cd).toBeCloseTo((WINDUP['hammer-guard'] as number) * soldierRate(s));
  s.hp -= 50;
  expect(mend(s, 10)).toBeCloseTo(11);
  expect(mend(s, 100)).toBeCloseTo(39);
  expect(s.hp).toBe(s.def.hp);
  expect(regenBreakdown(s).final).toBeCloseTo((s.def.regen + campHps(s)) * (1 + bonus.healing));
  expect(atkBreakdown(s).final).toBe(shotDmg(s, s.def.dmg));
  expect(armorBreakdown(s).final).toBe(soldierArmor(s));
  expect(spdBreakdown(s).final).toBeCloseTo(s.def.spd);
  for (const calc of [atkBreakdown, armorBreakdown, spdBreakdown, rangeBreakdown, rateBreakdown, regenBreakdown]) {
    const a = calc(s);
    expect(a.parts.reduce((v, p) => v + p.delta, a.base)).toBeCloseTo(a.final);
  }
});

test('same aura takes the strongest in range including self, never gains radius from a giant body', () => {
  freshGame(true);
  const target = uSpawn('sniper', 0, 0);
  const other = uSpawn('sniper', 0, 0, SUPPORT_F);
  const base = soldierRate(target);
  const source = uSpawn('guardsman', 6, 0);
  setUnitBoost('guardsman', { ...growth, ...banner });
  solIndex();
  expect(armyAuraRate(source)).toBeCloseTo(1 / 1.06);
  expect(armyAuraRate(other)).toBe(1);
  expect(soldierRate(target)).toBeCloseTo(base / 1.06);
  for (let k = 0; k < 9; k++) uSpawn('guardsman', 6, 0);
  for (let k = 0; k < 10; k++) uSpawn('ranger', 20, 20);
  const strong = uSpawn('ranger', 1, 0);
  solIndex();
  expect(soldierRate(target)).toBeCloseTo(base / 1.06);
  expect(armyAuraAt(UDEF.sniper, HUMAN, -0.01, 0)).toBe(1);
  expect(armyAuraAt(UDEF.hero, HUMAN, 2, 0)).toBe(1);
  expect(armyAuraAt(UDEF.ghoul, HUMAN, 2, 0)).toBe(1);
  expect(armyAuraAt(UDEF.caldera, HUMAN, 2, 0)).toBe(1);
  setUnitBoost('ranger', { auraHaste: 0.25, auraRadius: 2 });
  expect(rateBreakdown(target).final).toBeCloseTo(base / 1.25);
  expect(soldierRate(target)).toBeCloseTo(base / 1.25);
  strong.x = 3;
  expect(soldierRate(target)).toBeCloseTo(base / 1.06);
  strong.x = 2;
  expect(soldierRate(target)).toBeCloseTo(base / 1.25);
  strong.f = SUPPORT_F;
  expect(soldierRate(target)).toBeCloseTo(base / 1.06);
  strong.f = HUMAN;
  expect(soldierRate(target)).toBeCloseTo(base / 1.25);
  setUnitBoost('ranger', { auraHaste: 0.25, auraRadius: 1 });
  expect(soldierRate(target)).toBeCloseTo(base / 1.06);
  strong.x = 0;
  expect(soldierRate(target)).toBeCloseTo(base / 1.25);
  strong.alive = false;
  expect(soldierRate(target)).toBeCloseTo(base / 1.06);
  setUnitBoost('guardsman');
  expect(soldierRate(target)).toBe(base);
});

test('a garrison keeps its rank, hp share and timer across a swap and a load, with no outward aura', () => {
  freshGame(true);
  const [x, z] = findSpot('tower');
  openGround(x, z, 10);
  const b = placeBuilding('tower', x, z, true);
  const s = uSpawn('guardsman', ...freeNear(x - 4, z + 4));
  s.kills = RANKS[0].kills;
  rankPromote(s);
  s.hp *= 0.4;
  expect(command({ t: 'garrison', ids: [s.id], id: b.id })).toBe('');
  expect(runSim(20, () => b.garN === 1)).toBe(true);
  const share = (b.garHp[0] as number) / s.def.hp;
  const cd = b.garCd[0];
  setUnitBoost('guardsman', { ...growth, ...banner });
  const d = rankedDef(UDEF.guardsman, 1);
  expect(b.garHp[0]).toBeCloseTo(share * d.hp);
  expect(b.garCd[0]).toBe(cd);
  expect(armyAuraAt(UDEF.sniper, HUMAN, x, z)).toBe(1);
  setUnitBoost('ranger', banner);
  uSpawn('ranger', x + 4, z);
  const before = stateHash();
  const saved = saveGame();
  setUnitBoost('guardsman');
  expect(stateHash()).not.toBe(before);
  loadGame(saved);
  expect(stateHash()).toBe(before);
  const tower = BLD.find((v) => v.id === b.id);
  expect(tower?.garHp[0]).toBeCloseTo(share * d.hp);
  expect(armyAuraAt(d, HUMAN, x, z)).toBeCloseTo(1 / 1.06);
  expect(command({ t: 'unload', id: b.id })).toBe('');
  const out = SOL.find((u) => u.alive && u.def.key === 'guardsman');
  expect(out?.def).toEqual(d);
  expect(out?.hp).toBeCloseTo(share * d.hp);
});

test('invalid values and ranged enlargement are rejected without changing the table or the state hash', () => {
  freshGame(true);
  const start = stateHash();
  expect(() => setUnitBoost('sniper', growth)).toThrow();
  expect(() => setUnitBoost('guardsman', { dmg: Number.NaN })).toThrow();
  expect(() => setUnitBoost('guardsman', { hp: -0.5 })).toThrow();
  expect(() => setUnitBoost('ranger', { auraRadius: 4 })).toThrow();
  expect(stateHash()).toBe(start);
  setUnitBoost('ranger', banner);
  const equipped = stateHash();
  expect(equipped).not.toBe(start);
  setUnitBoost('ranger', { auraHaste: banner.auraHaste, auraRadius: 4 });
  expect(stateHash()).not.toBe(equipped);
  setUnitBoost('ranger');
  expect(G.unitBoosts).toEqual({});
  expect(stateHash()).toBe(start);
});

test.each([0, 1] as const)(
  'armor refinement of branch %i never shares a cache entry with another level or rank',
  (branch) => {
    freshGame(true);
    const s = uSpawn('guardsman', 1, 5);
    s.kills = RANKS[0].kills;
    rankPromote(s);
    setUnitBoost('guardsman', growth);
    const base = UDEF.guardsman;
    G.spec.armor = branch;
    for (let level = TECH_MAX; level <= 24; level++) {
      G.tech.armor = level;
      refreshSoldiers();
      const pool = Math.round(base.hp * (1 + RANKS[0].hp) * techHpMul());
      expect(s.def.hp).toBe(Math.round(pool * (1 + growth.hp)));
      expect(s.def.armor).toBe((base.armor ?? 0) + techArmorAdd());
      expect(s.hp).toBe(s.def.hp);
      expect(rankedDef(base, 0).hp).toBe(Math.round(Math.round(base.hp * techHpMul()) * (1 + growth.hp)));
    }
  },
);

test('a held unit hits at its extended reach and a mid-combat save resumes on the same tick', () => {
  freshGame(true);
  const [x, z] = freeNear(0, 7);
  openGround(x, z, 10);
  const s = uSpawn('guardsman', x, z);
  const i = zSpawn(ZTYPE.walker, x, z + soldierRange(s) * (1 + growth.size / 2) + ZT[ZTYPE.walker].rad, false);
  const initial = Z.hp[i];
  expect(command({ t: 'halt', kind: 'hold', ids: [s.id] })).toBe('');
  setUnitBoost('guardsman', { ...growth, ...banner });
  runSim(0.1);
  const saved = saveGame();
  runSim(2);
  expect(Z.hp[i]).toBeLessThan(initial);
  const end = stateHash();
  loadGame(saved);
  runSim(2);
  expect(stateHash()).toBe(end);
});
