// Hero loot pools, shop and legacy conversion, combat effects, power and the attack tip.
import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { AFFIX, GEAR } from '../data/affixes.ts';
import { dmgMul, SPELL_ATK } from '../data/damage.ts';
import { REROLL } from '../data/forge.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { IDEF, MELEE_CHARM, MELEE_WEAPON } from '../data/items.ts';
import { LEGEND, LEGEND_POOL, type LegendKey } from '../data/legend.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { SKILL } from '../data/skills.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { dummy, findSpot, freshGame, openGround, runSim, withHero } from '../dev/test-fixtures.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { cleave } from '../heroes/iron-skills.ts';
import { gearTip } from '../hud/gear-text.ts';
import { soldierCombat } from '../hud/sel-stats.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { gearGain } from '../units/power.ts';
import { strike } from '../units/projectiles.ts';
import { onHitBreakdown } from '../units/stat-breakdown.ts';
import { SOL } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { type Gear, gearSlot, rollGear, rollGrowth, rollSetPiece } from './gear.ts';
import { fitEarlyGear } from './pools.ts';

test.each(HERO_KINDS)('%s rolls only usable bases, secondary stats and legends, even on special items', (kind) => {
  withHero(HEROES[kind].unit);
  const r = rngStream(5, 'pools');
  const seen = new Set<string>();
  const stats = new Set<string>();
  const weapons = new Set<string>();
  for (let i = 0; i < 1000; i++) {
    for (const g of [rollGear(i % QUALITY.length, 8, r), rollSetPiece(8, r), rollGrowth(8, r)]) {
      if (g.leg) seen.add(g.leg);
      if (GEAR[g.base].slot === 'weapon') weapons.add(g.base);
      for (const a of g.aff) stats.add(a.k);
    }
  }
  expect(seen).toEqual(new Set(LEGEND_POOL[kind]));
  expect(weapons).toEqual(new Set(kind === 'watcher' ? ['bow', 'crossbow'] : [MELEE_WEAPON[kind]]));
  expect(stats.has('range')).toBe(kind === 'watcher');
  for (const k of ['splash', 'recovery']) expect(stats.has(k)).toBe(kind !== 'watcher');
});

test('before summoning, orange is universal and early bows and reach fit the chosen hero on summon', () => {
  freshGame();
  const r = rngStream(7, 'early');
  for (let i = 0; i < 20; i++) expect(rollGear(Q.orange, 5, r).leg).toBe('corpse');
  const g: Gear = { base: 'bow', q: Q.blue, lv: 2, aff: [{ k: 'range', v: AFFIX.range.base }] };
  G.hero.items[0] = g;
  const early = rollGrowth(4, r);
  G.loot.drops.push({
    id: G.loot.next++ as (typeof G.loot.drops)[number]['id'],
    gear: early,
    x: 0,
    z: 0,
    t: 0,
    lock: false,
  });
  const b = placeBuilding('altar', ...findSpot('altar'), true);
  expect(command({ t: 'train', id: b.id, unit: 'iron' })).toBe('');
  expect(runSim(60, () => G.hero.summoned)).toBe(true);
  expect(g.base).toBe(MELEE_WEAPON.iron);
  expect(early.base).toBe(g.base);
  expect(g.aff).toEqual([{ k: 'recovery', v: AFFIX.recovery.base }]);
});

test('cross-class vault gear keeps its legend, even the soul box adapts its inherited off-class affix', () => {
  freshGame();
  const g: Gear = { base: 'ring', q: Q.blue, lv: 2, aff: [], ate: [{ k: 'splash', v: AFFIX.splash.base }] };
  G.hero.items[gearSlot(g)] = g;
  fitEarlyGear();
  expect(g.ate).toEqual([{ k: 'range', v: AFFIX.range.base }]);
  G.hero.kind = 'iron';
  wear('thunder');
  fitEarlyGear();
  expect(G.hero.items[0]).toMatchObject({ base: LEGEND.thunder.base, leg: 'thunder' });
  expect(g.ate).toEqual([{ k: 'recovery', v: AFFIX.recovery.base }]);
});

test.each(HERO_KINDS)('%s shop and reroll use the hero pool', (kind) => {
  const { hero } = withHero(HEROES[kind].unit);
  const range = hero.def.range;
  expect(command({ t: 'buy', item: 'sword' })).toBe('');
  expect(command({ t: 'buy', item: 'scope' })).toBe('');
  expect(hero.def.range).toBe(range + (kind === 'watcher' ? (IDEF.scope.range ?? 0) : 0));
  if (kind === 'watcher') return;
  expect((G.hero.items[0] as Gear).base).toBe(MELEE_WEAPON[kind]);
  expect(hero.def.recovery).toBe(MELEE_CHARM.recovery);
  const g = rollGrowth(5, rngStream(12, 'roll'));
  G.hero.items[0] = g;
  G.mats.dust = REROLL.cost.dust * 100;
  for (let i = 0; i < 100; i++) {
    expect(command({ t: 'reroll', slot: 0, index: 1 })).toBe('');
    expect(command({ t: 'reroll', slot: 0, pick: 0 })).toBe('');
    expect(g.aff.some((a) => a.k === 'range')).toBe(false);
  }
});

function wear(leg: LegendKey): void {
  const g: Gear = { base: LEGEND[leg].base, q: Q.orange, lv: 6, aff: [], leg };
  G.hero.items[gearSlot(g)] = g;
  heroRefresh();
  EV.clear();
}
const event = (kind: number): boolean => EV.kind.subarray(0, EV.n).includes(kind);
const loss = (i: number): number => Z.mhp[i] - Z.hp[i];

test.each(['splash', 'recovery'] as const)('%s changes a live blow, power and both tips', (k) => {
  const { hero } = withHero('blademaster');
  const v = AFFIX[k].base;
  const g: Gear = { base: 'longsword', q: Q.green, lv: 4, aff: [{ k, v }] };
  expect(gearGain(g)).toBeGreaterThan(0);
  G.hero.items[0] = g;
  heroRefresh();
  expect(JSON.stringify(gearTip(g))).toContain(AFFIX[k].name);
  expect(onHitBreakdown(hero, k).parts[0].delta).toBe(v);
  expect(soldierCombat(hero, 'stop').atk?.lines().join('')).toContain(AFFIX[k].name);
  hero.hp -= 100;
  const before = hero.hp;
  const j = dummy(hero.x + 1, hero.z + 1, ZTYPE.walker);
  const i = dummy(hero.x + 1, hero.z, ZTYPE.walker);
  // Exclude allied arrows and counter-hits during the new sword windup.
  for (const ally of SOL) if (ally !== hero) ally.cd = 2;
  Z.stun[i] = Z.stun[j] = 2;
  expect(command({ t: 'halt', kind: 'hold', ids: [hero.id] })).toBe('');
  expect(runSim(1, () => hero.shotT === 0)).toBe(true);
  expect(Math.max(loss(i), loss(j))).toBeGreaterThan(0);
  if (k === 'splash') expect(Math.min(loss(i), loss(j))).toBeCloseTo(v);
  else expect(hero.hp).toBeGreaterThanOrEqual(before + v);
});

test.each(['quake', 'rime'] as const)('%s cleaves, with chill only on the frost weapon', (leg) => {
  const { hero } = withHero(leg === 'quake' ? 'iron' : 'lichking');
  wear(leg);
  const i = dummy(hero.x, hero.z, ZTYPE.walker);
  const j = dummy(hero.x + 1, hero.z, ZTYPE.walker);
  cleave(i, hero.def.dmg);
  expect(loss(j)).toBe(LEGEND[leg].dmg);
  expect(loss(i)).toBe(0);
  for (const z of [i, j]) expect(Z.slow[z]).toBe(leg === 'rime' ? LEGEND.rime.slow : 0);
  expect(event(leg === 'quake' ? E.cleave : E.frostBite)).toBe(true);
});

test('shield wall heals with the bastion', () => {
  const { hero } = withHero('iron');
  wear('bastion');
  hero.hp = 1;
  expect(command({ t: 'learn', skill: 'bulwark' })).toBe('');
  expect(command({ t: 'cast', skill: 'bulwark', x: 0, z: 0 })).toBe('');
  expect(hero.hp).toBe(1 + LEGEND.bastion.heal);
  expect(event(E.heroHeal)).toBe(true);
});

test('tempest only chains on a critical hit', () => {
  const { hero } = withHero('blademaster');
  wear('tempest');
  const i = dummy(hero.x, hero.z);
  const j = dummy(hero.x + 1, hero.z);
  strike(i, 1, 'normal', false, hero);
  expect(loss(j)).toBe(0);
  strike(i, 1, 'normal', true, hero);
  expect(loss(j)).toBe(LEGEND.tempest.dmg);
  expect(event(E.chain)).toBe(true);
});

test.each(['gale', 'glacier'] as const)('%s adds a burst at the cast destination', (leg) => {
  const ice = leg === 'glacier';
  const { hero } = withHero(ice ? 'lichking' : 'blademaster');
  const skill = ice ? 'frostnova' : 'dash';
  wear(leg);
  openGround(hero.x, hero.z, 8);
  const x = hero.x + 4;
  const z = hero.z;
  const i = dummy(x, z, ZTYPE.walker);
  expect(command({ t: 'learn', skill })).toBe('');
  expect(command({ t: 'cast', skill, x, z })).toBe('');
  const type = ZT[ZTYPE.walker].armorType;
  const base = SKILL[skill].dmg[0] * dmgMul(SKILL[skill].atkType, type);
  expect(loss(i)).toBeCloseTo(base + LEGEND[leg].dmg * dmgMul(SPELL_ATK, type), 1);
  expect(event(ice ? E.frostBite : E.cleave)).toBe(true);
});
