// Legendary effects: orange rolls carry a legend on its base, worn in its base's slot, and each effect does what
// data/legend.ts says (split pierce, ember ground, dawn plate, cloak heal, chain lightning, corpse bursts).
import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { dmgMul } from '../data/damage.ts';
import { BAG0, HERO, HERO_KINDS } from '../data/hero.ts';
import { LEGEND, LEGEND_KEYS, type LegendKey } from '../data/legend.ts';
import { Q } from '../data/quality.ts';
import { SKILL } from '../data/skills.ts';
import { BURN } from '../data/status.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { runSim, withHero } from '../dev/test-fixtures.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { SOL, uDamage, uSpawn } from '../units/units.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { type Gear, gearName, gearSlot, rollGear } from './gear.ts';
import { auraShot, heroHit, heroShotLanded } from './legend.ts';
import { carryCheck } from './pickup.ts';

const TRINKET_SLOT = 5;
const legendary = (k: LegendKey): Gear => ({ base: LEGEND[k].base, q: Q.orange, lv: 10, aff: [], leg: k });
function carry(k: LegendKey): void {
  const g = legendary(k);
  G.hero.items[gearSlot(g)] = g;
  heroRefresh();
}
/** An awake, stunned walker at (x, z) with hp health, indexed for queries; its row. */
function dummy(x: number, z: number, hp = 1e6): number {
  const i = zSpawn(ZTYPE.walker, x, z, true);
  Z.hp[i] = Z.mhp[i] = hp;
  Z.stun[i] = 1e3; // stays where it was put
  zIndex();
  return i;
}
const lost = (i: number): number => Z.mhp[i] - Z.hp[i];

test('orange items roll a legend on its base and take its name; other qualities have none', () => {
  const r = rngStream(5, 'test');
  const seen = new Set<string>();
  for (const kind of HERO_KINDS) {
    G.hero.kind = kind;
    G.hero.summoned = true;
    for (let n = 0; n < 200; n++) {
      const g = rollGear(Q.orange, 8, r);
      expect(g.leg).toBeDefined();
      const k = g.leg as LegendKey;
      seen.add(k);
      expect(g.base).toBe(LEGEND[k].base);
      expect(gearName(g)).toBe(`${g.curse ? '诅咒·' : ''}${LEGEND[k].name}（8 级）`);
      expect(rollGear(Q.purple, 8, r).leg).toBeUndefined();
    }
  }
  expect(seen.size).toBe(LEGEND_KEYS.length);
});

test('two legends of one slot cannot both be worn: the second waits in the backpack', () => {
  withHero();
  carry('corpse');
  expect(carryCheck(legendary('ember'))).toBe(''); // the same trinket slot: into the backpack
  G.hero.items[BAG0] = legendary('ember');
  expect(command({ t: 'moveItem', from: BAG0, to: TRINKET_SLOT })).toBe('');
  expect(G.hero.items[BAG0]).toEqual(legendary('corpse'));
});

test('split quiver: pierce also hits both side lines for its share of the damage', () => {
  const { hero } = withHero();
  carry('split');
  command({ t: 'learn', skill: 'pierce' });
  const a = (LEGEND.split.angle * Math.PI) / 180;
  const d = 12;
  const mid = dummy(hero.x + d, hero.z);
  const sides = [
    dummy(hero.x + d * Math.cos(a), hero.z + d * Math.sin(a)),
    dummy(hero.x + d * Math.cos(a), hero.z - d * Math.sin(a)),
  ];
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 10, z: hero.z })).toBe('');
  expect(lost(mid)).toBe(SKILL.pierce.dmg[0]);
  for (const i of sides) expect(lost(i)).toBeCloseTo(SKILL.pierce.dmg[0] * LEGEND.split.dmg);
});

test('ember heart: the flare patch leaves burning ground once it ends', () => {
  const { hero } = withHero();
  carry('ember');
  command({ t: 'learn', skill: 'flare' });
  for (const u of SOL) if (u !== hero) u.alive = false;
  hero.def = { ...hero.def, dmg: 0 };
  const F = SKILL.flare;
  const L = LEGEND.ember;
  const id = Z.id[dummy(hero.x + 10, hero.z + 8)];
  expect(command({ t: 'cast', skill: 'flare', x: hero.x + 10, z: hero.z + 8 })).toBe('');
  runSim(F.dur + 0.2);
  expect(G.hero.embers.length).toBe(1);
  runSim(L.dur + 1);
  // plus the burn the patches left (zombie-burn.test.ts)
  const burnMax = BURN.dps * (F.dur + L.dur + BURN.dur) * dmgMul(BURN.atk, ZT[ZTYPE.fat].armorType);
  expect(lost(zRowOf(id, 0))).toBeGreaterThanOrEqual(F.dps[0] * F.dur + L.dps * L.dur - 1e-6);
  expect(lost(zRowOf(id, 0))).toBeLessThanOrEqual(F.dps[0] * F.dur + L.dps * L.dur + burnMax);
  expect(G.hero.embers).toEqual([]);
});

test('dawn plate: shorter dawn cooldown and less damage to the hero for a while after', () => {
  const { hero } = withHero();
  carry('dawnplate');
  G.hero.xp = HERO.xpTo[SKILL.dawn.learnAt[0] - 2];
  runSim(0.1);
  expect(command({ t: 'cast', skill: 'dawn', x: 0, z: 0 })).toBe('');
  expect(G.hero.cd.dawn).toBe(SKILL.dawn.cd[0] - LEGEND.dawnplate.cd);
  const take = (): number => {
    const before = hero.hp;
    uDamage(hero, 100, 'chaos');
    const t = before - hero.hp;
    hero.hp = before;
    return t;
  };
  const warded = take();
  runSim(LEGEND.dawnplate.ward + 0.1);
  expect(warded).toBeCloseTo(take() * LEGEND.dawnplate.take);
});

test('watchman cloak: a shot inside the aura heals the soldier', () => {
  const { hero } = withHero();
  const u = uSpawn('ranger', hero.x + 1, hero.z);
  u.hp = 10;
  auraShot(u);
  expect(u.hp).toBe(10);
  carry('cloak');
  auraShot(u);
  expect(u.hp).toBe(10 + LEGEND.cloak.heal);
});

test('thunder bow: some landed shots arc to the nearest zombies within range, never further', () => {
  const { hero } = withHero();
  const T = LEGEND.thunder;
  const at = dummy(hero.x + 30, hero.z);
  const near = [1, 2, 3].map((k) => dummy(hero.x + 30 + k * (T.r - 1), hero.z));
  const far = dummy(hero.x + 30, hero.z + T.r * 4);
  for (let n = 0; n < 60; n++) heroShotLanded(at);
  expect(lost(near[0])).toBe(0);
  carry('thunder');
  for (let n = 0; n < 60; n++) heroShotLanded(at);
  for (const i of near) expect(lost(i) % T.dmg).toBe(0);
  expect(lost(near[0])).toBeGreaterThan(0);
  expect(lost(near[2])).toBe(lost(near[0])); // a chain runs on along the line
  expect(lost(far)).toBe(0);
});

test('corpse ring: zombies the hero kills may burst at the end of the step', () => {
  const { hero } = withHero();
  carry('corpse');
  const C = LEGEND.corpse;
  const x = hero.x + 30;
  const tough = dummy(x, hero.z + C.r - 1);
  const kills = hero.kills;
  for (let n = 0; n < 40; n++) heroHit(dummy(x, hero.z, 1), 10, 'chaos');
  expect(hero.kills).toBe(kills + 40);
  expect(lost(tough)).toBe(0);
  runSim(0.05);
  expect(lost(tough)).toBeGreaterThan(0);
  expect(lost(tough) % C.dmg).toBe(0);
});
