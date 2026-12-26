// From the fall of the emperor to the second coming of a calamity: the seal, the nests, breeding, the way out, death.
import { hypot } from '@wc3dev/core';
import { beforeEach, describe, expect, test } from 'vitest';
import { HORDE_F } from '../ai/horde-state.ts';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { HUNTERS } from '../calamity/roll.ts';
import { CRADLES, KINDS } from '../data/calamity-nests.ts';
import { BREED, HARD, SEAL, WEIGHT } from '../data/calamity-war.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { cradle, fiendOf, hasten, openGame, pass, placeOf, sealGame } from '../dev/seal-fixture.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { emperorFell, recordEmperor } from '../sky/legacy.ts';
import { FIGHTERS } from '../sky/roster.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { BLAME, zDamage } from '../zombies/zombie-damage.ts';
import { zIndex, zRowOf } from '../zombies/zombies.ts';
import { breed, breedCheck, taxOf } from './breed.ts';
import { before, breakSeal, calamitiesFree, nestOf, siteOf } from './seal.ts';

const tier = (): number => 2;
const row = (key: number): number => zRowOf(key, -1);
const plains = MAP_PRESETS.find((p) => p.id === 'endless_plains')?.map;
/** Slays the wild emperor through both his forms; `f` strikes the last blow. */
function slayEmperor(f = -1): void {
  newGame(1, 1, plains);
  foundBaseAt(CAMP.x, CAMP.z, false);
  zIndex();
  const boss = FIGHTERS.find((m) => m.id === 'J2');
  if (!boss) throw Error('no emperor');
  const s = uSpawn('guardsman', boss.x, boss.z + 9, HUMAN);
  s.hp = 1e6;
  s.def = { ...s.def, hp: 1e6, dmg: 0, spd: 0 };
  zDamage(row(boss.key), 1, 'normal');
  pass(6);
  zDamage(row(boss.key), 1e6, 'normal');
  pass(12);
  expect(boss.id).toBe('J3');
  expect(calamitiesFree()).toBe(false);
  BLAME.f = f;
  zDamage(row(boss.key), 1e6, 'normal');
  BLAME.f = -1;
  pass(1);
}

describe('the seal', () => {
  test('breaks with the wild emperor, once, and five nests stand far apart on the open side', () => {
    slayEmperor();
    expect(emperorFell()).toBe(true);
    expect(G.unsealed.by).toBe('emperor');
    const { cradles } = G.unsealed;
    expect(cradles.map((c) => c.kind)).toEqual([...KINDS]);
    for (const c of cradles) {
      expect(siteOf(c)?.def.key).toBe(CRADLES[c.kind].key);
      expect(hypot(c.x - CAMP.x, c.z - CAMP.z)).toBeGreaterThan(SEAL.city * 0.6);
      for (const o of cradles) if (o !== c) expect(hypot(o.x - c.x, o.z - c.z)).toBeGreaterThan(26);
    }
    const when = G.unsealed.freed;
    recordEmperor(0, 0);
    breakSeal('father');
    pass(1);
    expect([G.unsealed.freed, G.unsealed.by, G.unsealed.cradles.length]).toEqual([when, 'emperor', 5]);
  });
  test('holds when somebody else slew him, though his fall is remembered', () => {
    slayEmperor(HORDE_F);
    expect(emperorFell()).toBe(true);
    expect(calamitiesFree()).toBe(false);
  });
  test('is not touched by a hired emperor’s death', () => {
    sealGame();
    const s = uSpawn('sky-emperor', CAMP.x + 9, CAMP.z, HUMAN);
    pass(1);
    s.hp = 0;
    s.alive = false;
    pass(2);
    expect(calamitiesFree()).toBe(false);
  });
  test('a match in which it holds keeps nothing of it', () => {
    sealGame();
    pass(3);
    expect(G.unsealed.cradles).toHaveLength(0);
    expect(HUNTERS).toHaveLength(0);
  });
});

describe('breeding', () => {
  beforeEach(() => openGame());

  test('the first costs nothing and comes out to the second it was foretold for', () => {
    pass(1.1);
    const c = G.unsealed.cradles.find((o) => o.due);
    if (!c) throw Error('nothing is bred');
    expect(c.due - G.unsealed.freed).toBeCloseTo(BREED.first[tier()], -0.4);
    expect(G.unsealed.gift).toBe(true);
    const { due } = c;
    G.time = due - 8;
    pass(12, () => !c.due);
    expect(G.time - due).toBeLessThan(0.11);
    expect(nestOf(c)?.state).toBe('out');
    expect(c.guards.length || pass(0.1)).toBeTruthy();
    expect(c.guards).toHaveLength(HARD.guards[tier()]);
  });
  test('the others wait for their price, one of a kind and so many at a time', () => {
    pass(1.1);
    const [first] = G.unsealed.cradles.filter((o) => o.due);
    const [a, b, d] = G.unsealed.cradles.filter((o) => o !== first);
    expect(breed(first)).not.toBe('');
    expect(breedCheck(a)).toContain('noRes');
    G.unsealed.fund = [5000, 5000, 5000];
    expect(breed(a)).toBe('');
    expect(breed(a)).not.toBe('');
    expect(G.unsealed.fund[0]).toBe(5000 - (BREED.price.essence ?? 0));
    expect(breed(b)).toBe('');
    // hard keeps three at a time
    expect(breed(d)).not.toBe('');
  });
  test('nobody interferes: all five have come within the time the table gives', () => {
    const seen = new Map<string, number>();
    const all = pass(BREED.all[tier()] + 30, () => {
      for (const c of G.unsealed.cradles) if (c.who && !c.due && !seen.has(c.kind)) seen.set(c.kind, G.time);
      // whoever is out leaves the field, so that the test is quick
      for (const m of HUNTERS) if (!m.den) m.drill = 'idle';
      return seen.size === 5;
    });
    expect(all).toBe(true);
    const last = Math.max(...seen.values()) - G.unsealed.freed;
    expect(last).toBeGreaterThan(BREED.all[tier()] - 60);
    expect(last).toBeLessThan(BREED.all[tier()] + 20);
  });
});

describe('a nest', () => {
  beforeEach(() => openGame());

  test('torn down takes with it what stirs inside, and nothing is paid back', () => {
    const c = cradle('K24');
    hasten(c, 4);
    pass(1);
    expect(c.who).toBeGreaterThan(0);
    const { fund } = G.unsealed;
    const before = [...fund];
    const b = siteOf(c);
    if (b) bDestroy(b);
    pass(0.1);
    expect([c.who, c.due]).toEqual([0, 0]);
    expect(HUNTERS).toHaveLength(0);
    expect(fund[0] - before[0]).toBeLessThan(5);
    pass(6);
    expect(HUNTERS).toHaveLength(0);
  });
  test('needs no hive', () => {
    expect(BLD.some((b) => b.def.lair)).toBe(false);
    expect(G.unsealed.cradles.every(siteOf)).toBe(true);
  });
  test('a walled-up way out is broken open after a while', () => {
    const c = cradle('K24');
    hasten(c, 6);
    const at = before(c, 3);
    const across = Math.abs(Math.sin(c.yaw)) > 0.5;
    const walls = [-3, -2, -1, 0, 1, 2, 3].map((k) =>
      placeBuilding('swall', at.x + (across ? 0 : k), at.z + (across ? k : 0), true, HUMAN),
    );
    pass(7);
    expect(nestOf(c)?.state).toBe('wait');
    pass(BREED.patience - 3);
    expect(walls.every((b) => b.alive)).toBe(true);
    expect(pass(3 + BREED.batter * 4, () => !c.due)).toBe(true);
    expect(walls.some((b) => !b.alive)).toBe(true);
  });
});

describe('one that fell', () => {
  test('is mourned by the others, may come again later, and dearer', () => {
    openGame();
    const c = cradle('K24');
    const o = cradle('R01');
    hasten(c, 6);
    hasten(o, 6);
    pass(16);
    const m = fiendOf(c);
    m.fall();
    pass(0.2);
    expect([c.who, c.dead]).toEqual([0, 1]);
    expect(fiendOf(o).duty?.wrath).toBeGreaterThan(G.time);
    expect(taxOf(c)).toBe(1 + INDUSTRY.rebirth);
    G.unsealed.fund = [9000, 9000, 9000];
    expect(breed(c)).not.toBe('');
    G.time += INDUSTRY.cooldown;
    c.due = 0;
    expect(breed(c)).toBe('');
    expect(HUNTERS.filter((h) => h.form === 'K24').length).toBeLessThan(2);
  });
});

describe('the way to the city', () => {
  test('the bone emperor comes out, grows, goes for the city and breaks what is there', () => {
    openGame();
    const c = cradle('K24');
    hasten(c, 6);
    const house = placeBuilding('house', BLD[0].x + 8, BLD[0].z, true, HUMAN);
    pass(14);
    const m = fiendOf(c);
    expect(m.hand.lens.k).toBe(m.nature.scale);
    expect(m.full).toBe(m.nature.hp * WEIGHT.K24.life * HARD.life[tier()]);
    c.born = -1000;
    const reached = pass(120, () => hypot(placeOf(m)[0] - CAMP.x, placeOf(m)[1] - CAMP.z) < 14);
    expect(reached).toBe(true);
    pass(40, () => !house.alive);
    expect(house.alive).toBe(false);
  });
});

describe('a match saved', () => {
  test.each([
    ['while it breeds', 1],
    ['while it breaks out', 9],
    ['while it grows before its nest', 13.2],
    ['on the way to the city', 30],
  ])('%s goes on as if it had not been', (_name, after) => {
    openGame();
    const c = cradle('K24');
    hasten(c, 6);
    c.born = -1000;
    for (let k = 0; k < 6; k++) uSpawn('guardsman', c.x + 14 + k, c.z + 14, HUMAN);
    pass(after);
    const save = structuredClone(saveGame());
    pass(12);
    const told = stateHash();
    loadGame(save);
    pass(12);
    expect(stateHash()).toBe(told);
    expect(SOL.length).toBeGreaterThan(0);
  });
  test('before a walled-up door goes on as if it had not been', () => {
    openGame();
    const c = cradle('K24');
    hasten(c, 6);
    const at = before(c, 2);
    placeBuilding('swall', at.x, at.z, true, HUMAN);
    pass(20);
    expect(nestOf(c)?.state).toBe('wait');
    const save = structuredClone(saveGame());
    pass(16);
    const told = stateHash();
    loadGame(save);
    pass(16);
    expect(stateHash()).toBe(told);
  });
});
