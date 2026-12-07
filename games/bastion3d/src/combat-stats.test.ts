// WC3 combat stats: crits at their odds (shown as crit hits), armor cutting damage, evasion of blows and shots,
// and items and talents adding to them.
import { expect, test } from 'vitest';
import { blowOn, critChance, rollShot } from './combat-stats.ts';
import { command } from './commands.ts';
import { IDEF } from './data/items.ts';
import { ARMOR_K, SOLDIER, UDEF } from './data/units.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { fireProj, stepProjs } from './projectiles.ts';
import { withHero } from './test-fixtures.ts';
import { armorTake, uDamage, uSpawn } from './units.ts';
import { Z, zDamage, zDodges, zIndex, zSpawn } from './zombies.ts';

const count = (kind: number): number => {
  let n = 0;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === kind) n++;
  return n;
};

test('items add crit, evasion and armor to the hero', () => {
  const { hero } = withHero();
  G.gold = 1e4;
  const before = { ...hero.def };
  for (const k of ['blade', 'cloak', 'armor'] as const) expect(command({ t: 'buy', item: k })).toBe('');
  expect(hero.def.crit).toBeCloseTo((before.crit ?? 0) + (IDEF.blade.crit ?? 0));
  expect(hero.def.evade).toBeCloseTo((before.evade ?? 0) + (IDEF.cloak.evade ?? 0));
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
  fireProj(hero.x, 1, hero.z, zi, 50, SOLDIER.arrow, hero.slot, true);
  fireProj(hero.x, 1, hero.z, zi, 10, SOLDIER.arrow, hero.slot);
  for (let k = 0; k < 20; k++) stepProjs(0.05);
  expect(count(E.zombieCrit)).toBe(1);
  expect(count(E.zombieHit)).toBe(1);
});

test('zombie armor cuts every hit; evasive zombies dodge single shots, never splash', () => {
  withHero();
  const fat = zSpawn(ZTYPE.fat, 0, 0, true);
  const hp0 = Z.hp[fat];
  zDamage(fat, 100);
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
  uDamage(hero, 100);
  const a = UDEF.hero.armor ?? 0;
  expect(hp0 - hero.hp).toBeCloseTo(100 / (1 + a * ARMOR_K));
  expect(armorTake(ranger.def)).toBe(1);
  hero.def.evade = 1;
  const hp1 = hero.hp;
  EV.clear();
  blowOn(hero, 30);
  expect(hero.hp).toBe(hp1);
  expect(count(E.evaded)).toBe(1);
  const r0 = ranger.hp;
  blowOn(ranger, 30);
  expect(r0 - ranger.hp).toBe(30);
});
