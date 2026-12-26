// The sky forge's guards and landmarks on a real map: asleep, woken, fighting, home again, saved, and what they keep.
import { hypot } from '@wc3dev/core';
import { beforeEach, describe, expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { MAP_SITE, SITE_BODY } from '../data/map-layer.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { UNIT, type UnitId } from '../data/sky-units.ts';
import { SKY_POSTS, SKY_RANK, type SkySite } from '../data/sky-wild.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import type { Emperor } from './emperor.ts';
import type { Fighter } from './fighter.ts';
import { emperorFell } from './legacy.ts';
import { FIGHTERS } from './roster.ts';
import { WAR } from './war.ts';

const plains = MAP_PRESETS.find((p) => p.id === 'endless_plains');
beforeEach(() => {
  newGame(1, 1, plains?.map);
  foundBaseAt(CAMP.x, CAMP.z, false);
  zIndex();
});
const of = (id: UnitId): Fighter => {
  const m = FIGHTERS.find((f) => f.id === id);
  if (!m) throw Error(`no ${id}`);
  return m;
};
const row = (m: Fighter): number => zRowOf(m.key, -1);
const siteOf = (key: SkySite): number => LAYER.doc?.sites.findIndex((s) => s.appearance === key) ?? -1;
const ahead = (m: Fighter, far: number): [number, number] => [m.x + Math.sin(m.yaw) * far, m.z + Math.cos(m.yaw) * far];
/** A soldier who cannot fall, `far` metres before the guard's door. */
function bait(m: Fighter, far: number): Soldier {
  const s = uSpawn('guardsman', ...ahead(m, far), HUMAN);
  s.hp = 1e6;
  s.def = { ...s.def, hp: 1e6, dmg: 0, spd: 0 };
  return s;
}
const hurtBy = (s: Soldier): number => 1e6 - s.hp;
const slay = (m: Fighter): void => {
  zDamage(row(m), 1e6, 'normal');
};
/** The emperor, awake and past his change. */
function ascended(): Emperor {
  const boss = of('J2') as Emperor;
  bait(boss, 9);
  zDamage(row(boss), 1, 'normal');
  runSim(6);
  slay(boss);
  runSim(12);
  return boss;
}

test('plains highlands keeps the five halls with their guards asleep at the door', () => {
  for (const [key, post] of Object.entries(SKY_POSTS)) {
    const k = siteOf(key as SkySite);
    expect(k, key).toBeGreaterThanOrEqual(0);
    const camp = G.camps.find((c) => c.hall === key);
    expect(camp?.left, key).toBe(post.crew.length);
    const p = LAYER.sites[k];
    expect(hypot((camp?.x ?? 0) - p.x, (camp?.z ?? 0) - p.z), key).toBeLessThan(post.out + 6);
  }
  expect(FIGHTERS).toHaveLength(Object.values(SKY_POSTS).flatMap((p) => p.crew).length);
  for (const m of FIGHTERS) {
    expect(Z.state[row(m)]).toBe(ZSTATE.dormant);
    expect(Z.hp[row(m)]).toBe(UNIT[m.id].hp);
    expect(Z.rank[row(m)]).toBe(SKY_RANK[m.id]);
  }
});

test('nothing stirs while nobody comes near', () => {
  const at = FIGHTERS.map((m) => [m.x, m.z]);
  runSim(20);
  expect(FIGHTERS.map((m) => [m.x, m.z])).toEqual(at);
  expect(WAR.shots).toHaveLength(0);
});

describe('a woken guard', () => {
  test.each(['U01', 'U02', 'U03', 'U05', 'U06', 'U07', 'U08', 'J2'] as const)(
    '%s strikes the soldier before it',
    (id) => {
      const m = of(id);
      const s = bait(m, 5);
      zDamage(row(m), 1, 'normal');
      runSim(14);
      expect(hurtBy(s)).toBeGreaterThan(30);
      expect(row(m)).toBeGreaterThanOrEqual(0);
    },
  );

  test('breaks a building in its reach that nobody defends', () => {
    const m = of('U01');
    const b = placeBuilding('house', ...freeNearFp('house', ...ahead(m, 5)), true);
    const hp = b.hp;
    for (let t = 0; t < 12; t++) {
      zDamage(row(m), 1, 'normal');
      runSim(1);
    }
    expect(BLD.includes(b) ? b.hp : 0).toBeLessThan(hp);
  });

  test('left alone it walks home and heals', () => {
    const m = of('U07');
    const [x, z] = [m.x, m.z];
    const s = bait(m, 6);
    zDamage(row(m), 900, 'normal');
    runSim(5);
    expect(Z.hp[row(m)]).toBeLessThan(UNIT.U07.hp);
    SOL.splice(SOL.indexOf(s), 1);
    runSim(60);
    expect(hypot(m.x - x, m.z - z)).toBeLessThan(5);
    expect(Z.hp[row(m)]).toBe(UNIT.U07.hp);
    expect(Z.state[row(m)]).toBe(ZSTATE.dormant);
  });
});

describe('the wild emperor', () => {
  test('a deadly blow to his first form only makes him change, unhurt meanwhile, and he is whole again', () => {
    const boss = of('J2');
    bait(boss, 9);
    zDamage(row(boss), 1, 'normal');
    runSim(6);
    slay(boss);
    expect(row(boss)).toBeGreaterThanOrEqual(0);
    expect(boss.clip).toBe('Ascend');
    runSim(1);
    const hp = Z.hp[row(boss)];
    slay(boss);
    expect(Z.hp[row(boss)]).toBe(hp);
    runSim(12);
    expect(boss.id).toBe('J3');
    expect(Z.rank[row(boss)]).toBe(SKY_RANK.J3);
    expect(Z.hp[row(boss)]).toBe(UNIT.J3.hp);
    expect(emperorFell()).toBe(false);
  });

  test('left alone he sleeps again in his first form, whole, with nothing gathered', () => {
    const boss = ascended();
    boss.charge = 3;
    SOL.length = 0;
    runSim(60);
    expect(Z.state[row(boss)]).toBe(ZSTATE.dormant);
    expect([boss.id, boss.charge, boss.asleep]).toEqual(['J2', 0, true]);
    expect(Z.rank[row(boss)]).toBe(SKY_RANK.J2);
    expect(Z.hp[row(boss)]).toBe(UNIT.J2.hp);
    expect(emperorFell()).toBe(false);
  });
});

describe('the fall of the wild emperor', () => {
  test('only the fall of his second form is written down, once, and a load keeps it', () => {
    const boss = ascended();
    const plain = stateHash();
    slay(boss);
    runSim(0.1);
    const when = G.scn.emperorFell;
    expect(when).toBeGreaterThan(0);
    expect(stateHash()).not.toBe(plain);
    runSim(20);
    expect(G.scn.emperorFell).toBe(when);
    expect(FIGHTERS.includes(boss)).toBe(false);
    loadGame(structuredClone(saveGame()));
    runSim(1);
    expect(G.scn.emperorFell).toBe(when);
  });

  test('a stun stops his blows but never his change', () => {
    const boss = of('J2');
    bait(boss, 9);
    zDamage(row(boss), 1, 'normal');
    runSim(6);
    slay(boss);
    zStatusAdd(row(boss), 'stun', 30);
    runSim(8);
    expect(boss.id).toBe('J3');
    runSim(6);
    expect(['Idle', 'Walk']).toContain(boss.clip);
  });
});

test('hive, shrine and works are held and lost again; the vault opens once; the palace is nobody’s', () => {
  const keep = Object.keys(SKY_POSTS) as SkySite[];
  const own = () => keep.filter((key) => G.scn.own[siteOf(key)]);
  const send = () => {
    for (const key of keep) {
      const p = LAYER.sites[siteOf(key)];
      uSpawn('guardsman', p.x, p.z + SITE_BODY[key][1] + 1, HUMAN);
    }
  };
  send();
  runSim(5);
  expect(own()).toEqual([]);
  SOL.length = 0;
  // the guards fall, the emperor twice, and the sleepers of the open country leave
  for (let round = 0; round < 3; round++) {
    for (const m of [...FIGHTERS]) if (row(m) >= 0) slay(m);
    runSim(8);
  }
  Z.n = 0;
  SOL.length = 0;
  send();
  const gold = wallet(HUMAN).gold;
  runSim(5);
  expect(own()).toEqual(['sky-hive', 'sky-shrine', 'sky-works', 'sky-vault']);
  expect(wallet(HUMAN).gold - gold).toBeGreaterThan(400);
  const rich = wallet(HUMAN).gold;
  runSim(5);
  expect(wallet(HUMAN).gold - rich).toBeLessThan(200);
  SOL.length = 0;
  const { x, z } = LAYER.sites[siteOf('sky-hive')];
  Z.stun[zSpawn(ZTYPE.walker, x, z + SITE_BODY['sky-hive'][1] + 1)] = 60;
  runSim(MAP_SITE.loseT + 2);
  expect(own()).toEqual(['sky-shrine', 'sky-works', 'sky-vault']);
});

describe('a fight', () => {
  /** The hall's guards against plain soldiers: a save keeps no altered ones. */
  function brawl(id: UnitId): void {
    const m = of(id);
    for (let k = 0; k < 12; k++) uSpawn('guardsman', m.x - 6 + k, m.z + 8, HUMAN).hp = 4000;
    zDamage(row(m), 500, 'normal');
  }
  test.each(['J2', 'U08', 'U05'] as const)('with %s goes on unchanged after loading', (id) => {
    brawl(id);
    if (id === 'J2') {
      runSim(5);
      zDamage(row(of(id)), 1e6, 'normal');
      runSim(10);
    }
    runSim(6.3);
    const save = saveGame();
    runSim(10);
    const told = stateHash();
    loadGame(structuredClone(save));
    runSim(10);
    expect(stateHash()).toBe(told);
  });
  test('runs the same twice from the same seed', () => {
    const run = () => {
      newGame(1, 1, plains?.map);
      foundBaseAt(CAMP.x, CAMP.z, false);
      brawl('J2');
      runSim(25);
      return stateHash();
    };
    expect(run()).toBe(run());
  });
});
