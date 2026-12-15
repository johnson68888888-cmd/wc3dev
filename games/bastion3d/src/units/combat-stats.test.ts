// WC3 combat stats: crits at their odds (shown as crit hits), armor cutting damage, evasion of blows and shots,
// and items and talents adding to them.
import { expect, test } from 'vitest';
import { bDamage, placeBuilding } from '../buildings/buildings.ts';
import { ARMOR_TYPES, ATTACK_TYPES, type AtkType, BUILDING_ARMOR, dmgMul, MATRIX } from '../data/damage.ts';
import { BAG0 } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { materialMul } from '../data/material.ts';
import { ARMOR_K, SOLDIER, UDEF } from '../data/units.ts';
import { type ZombieType, ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { wallet } from '../sim/game-state.ts';
import { zDamage, zDodges } from '../zombies/zombie-damage.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { blowOn, critChance, rollShot } from './combat-stats.ts';
import { fireProj, stepProjs } from './projectiles.ts';
import { armorTake, uDamage, uSpawn } from './units.ts';

const count = (kind: number): number => {
  let n = 0;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === kind) n++;
  return n;
};

test('items add crit, evasion and armor to the hero', () => {
  const { hero } = withHero();
  wallet(HUMAN).gold = 1e4;
  const before = { ...hero.def };
  for (const k of ['blade', 'cloak', 'armor'] as const) expect(command({ t: 'buy', item: k })).toBe('');
  expect(hero.def.crit).toBeCloseTo((before.crit ?? 0) + (IDEF.blade.crit ?? 0));
  expect(hero.def.evade).toBeCloseTo((before.evade ?? 0) + (IDEF.cloak.evade ?? 0));
  expect(hero.def.armor).toBe(before.armor); // the mail waits in the backpack: the cloak holds the armor slot
  expect(command({ t: 'moveItem', from: BAG0, to: 3 })).toBe('');
  expect(hero.def.armor).toBe((before.armor ?? 0) + (IDEF.armor.armor ?? 0));
});

test('shots crit at their odds for critMul × damage; soldiers without odds never crit', () => {
  const { hero } = withHero();
  const ranger = uSpawn('ranger', hero.x + 2, hero.z);
  const n = 4000;
  let crits = 0;
  for (let k = 0; k < n; k++) {
    const r = rollShot(hero);
    if (r.crit) crits++;
    expect(r.dmg).toBe(r.crit ? hero.def.dmg * (hero.def.critMul ?? 1) : hero.def.dmg);
  }
  expect(crits / n).toBeCloseTo(critChance(hero.def), 1);
  expect(rollShot(ranger)).toEqual({ dmg: ranger.def.dmg, crit: false });
});

test('a critical shot lands as a crit hit; an ordinary one as a plain hit', () => {
  const { hero } = withHero();
  const zi = zSpawn(ZTYPE.fat, hero.x + 4, hero.z, true);
  Z.hp[zi] = Z.mhp[zi] = 1e6;
  zIndex();
  EV.clear();
  fireProj(hero.x, 1, hero.z, zi, 50, 'chaos', SOLDIER.arrow, hero.slot, true);
  fireProj(hero.x, 1, hero.z, zi, 10, 'chaos', SOLDIER.arrow, hero.slot);
  for (let k = 0; k < 20; k++) stepProjs(0.05);
  expect(count(E.zombieCrit)).toBe(1);
  expect(count(E.zombieHit)).toBe(1);
});

test('zombie armor cuts every hit; evasive zombies dodge single shots, never splash', () => {
  withHero();
  const fat = zSpawn(ZTYPE.fat, 0, 0, true);
  const hp0 = Z.hp[fat];
  zDamage(fat, 100, 'chaos');
  expect(hp0 - Z.hp[fat]).toBeCloseTo(100 / (1 + (ZT[ZTYPE.fat].armor ?? 0) * ARMOR_K));
  const run = zSpawn(ZTYPE.runner, 30, 30, true);
  const n = 4000;
  let dodged = 0;
  for (let k = 0; k < n; k++) if (zDodges(run)) dodged++;
  expect(dodged / n).toBeCloseTo(ZT[ZTYPE.runner].evade ?? 0, 1);
  const walker = zSpawn(ZTYPE.walker, -30, 30, true);
  for (let k = 0; k < 50; k++) expect(zDodges(walker)).toBe(false);
});

test('armor cuts damage by armor × k / (1 + armor × k); evasion dodges blows', () => {
  const { hero } = withHero();
  const ranger = uSpawn('ranger', hero.x + 2, hero.z);
  ranger.def = { ...ranger.def, armor: 0 };
  const hp0 = hero.hp;
  uDamage(hero, 100, 'chaos');
  const a = UDEF.hero.armor ?? 0;
  expect(hp0 - hero.hp).toBeCloseTo(100 / (1 + a * ARMOR_K));
  expect(armorTake(ranger.def)).toBe(1);
  hero.def.evade = 1;
  const hp1 = hero.hp;
  EV.clear();
  blowOn(hero, 30, 'chaos');
  expect(hero.hp).toBe(hp1);
  expect(count(E.evaded)).toBe(1);
  const r0 = ranger.hp;
  blowOn(ranger, 30, 'chaos');
  expect(r0 - ranger.hp).toBe(30);
});

test('attack type × armor type: every table cell is the multiplier, pairs left out and unknown types are 1', () => {
  const table: Record<string, Partial<Record<string, number>>> = MATRIX;
  for (const a of ATTACK_TYPES) for (const r of ARMOR_TYPES) expect(dmgMul(a, r)).toBe(table[a][r] ?? 1);
  expect(Object.keys(MATRIX).sort()).toEqual([...ATTACK_TYPES].sort());
  for (const row of Object.values(table)) for (const r of Object.keys(row)) expect(ARMOR_TYPES).toContain(r);
  expect(dmgMul('chaos', 'light')).toBe(1);
  expect(dmgMul('normal', 'heavy')).toBe(1);
  expect(dmgMul('laser' as AtkType, 'light')).toBe(1);
  expect(dmgMul('pierce', 'cloth' as (typeof ARMOR_TYPES)[number])).toBe(1);
});

test('zombie, soldier and building hits scale by the multiplier of their armor type', () => {
  const { hero } = withHero();
  const ranger = uSpawn('ranger', hero.x + 2, hero.z);
  const tower = placeBuilding('tower', ...findSpot('tower'), true);
  for (const atk of ATTACK_TYPES) {
    for (const t of [ZTYPE.walker, ZTYPE.runner, ZTYPE.fat]) {
      const i = zSpawn(t, 40, -40, true);
      const hp0 = Z.hp[i];
      zDamage(i, 10, atk);
      expect(hp0 - Z.hp[i]).toBeCloseTo(
        (10 * dmgMul(atk, ZT[t].armorType)) / (1 + ((ZT[t] as ZombieType).armor ?? 0) * ARMOR_K),
      );
    }
    for (const s of [hero, ranger]) {
      s.hp = s.def.hp;
      uDamage(s, 10, atk);
      expect(s.def.hp - s.hp).toBeCloseTo(10 * dmgMul(atk, s.def.armorType) * armorTake(s.def));
    }
    tower.hp = tower.mhp;
    bDamage(tower, 10, atk);
    expect(tower.mhp - tower.hp).toBeCloseTo(10 * dmgMul(atk, BUILDING_ARMOR) * materialMul('tower', atk));
  }
});
