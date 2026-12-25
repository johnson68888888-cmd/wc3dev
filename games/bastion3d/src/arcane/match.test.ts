// The arcane court's guards and landmarks on a real map: asleep, woken, fighting, home again, saved, and what they
// keep.
import { beforeEach, describe, expect, test } from 'vitest';
import { KIN, LORD_TURNS, type MageId } from '../data/arcane.ts';
import { ARCANE_BOON, ARCANE_POSTS, ARCANE_RANK, type ArcaneSite, guardOfMage } from '../data/arcane-wild.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, type Save, saveGame } from '../save/save.ts';
import { packBinary, unpackBinary } from '../save/save-pack.ts';
import { stateHash } from '../save/state-hash.ts';
import { altarBoon } from '../scenario/altar.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { FLOW_F, HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import type { Mage } from './mage.ts';
import { nextId, REALM } from './realm.ts';
import { MAGES } from './roster.ts';
import { raiseWard, WARDS } from './wards.ts';

beforeEach(() => {
  newGame(1, 1, MAP_PRESETS.find((p) => p.id === 'mist_highlands')?.map);
  foundBaseAt(CAMP.x, CAMP.z, false);
  zIndex();
});
const of = (id: MageId): Mage => {
  const m = MAGES.find((f) => f.id === id && f.key > 0);
  if (!m) throw Error(`no ${id}`);
  return m;
};
const row = (m: Mage): number => zRowOf(m.key, -1);
const siteOf = (key: ArcaneSite): number => LAYER.doc?.sites.findIndex((s) => s.appearance === key) ?? -1;
const hit = (m: Mage, dmg: number): void => {
  zDamage(row(m), dmg, 'chaos');
};
/** A soldier who cannot fall, `far` metres before the guard's door. */
function bait(m: Mage, far: number): Soldier {
  const s = uSpawn('guardsman', m.x + Math.sin(m.yaw) * far, m.z + Math.cos(m.yaw) * far, HUMAN);
  s.hp = 1e6;
  s.def = { ...s.def, hp: 1e6, dmg: 0, spd: 0 };
  return s;
}

test('mist highlands keeps the six halls with their guards asleep at the door', () => {
  for (const [key, post] of Object.entries(ARCANE_POSTS)) {
    expect(siteOf(key as ArcaneSite), key).toBeGreaterThanOrEqual(0);
    expect(G.camps.find((c) => c.hall === key)?.left, key).toBe(post.crew.length);
  }
  expect(MAGES).toHaveLength(Object.values(ARCANE_POSTS).flatMap((p) => p.crew).length);
  for (const m of MAGES) {
    expect(Z.state[row(m)]).toBe(ZSTATE.dormant);
    expect(Z.hp[row(m)]).toBe(KIN[m.id].hp);
    expect(Z.rank[row(m)]).toBe(ARCANE_RANK[guardOfMage(m.id)]);
  }
  const at = MAGES.map((m) => [m.x, m.z]);
  runSim(12);
  expect(MAGES.map((m) => [m.x, m.z])).toEqual(at);
  expect(REALM.shots).toHaveLength(0);
});

describe('a woken guard', () => {
  test.each(['U01', 'U02', 'U03', 'U04', 'U05', 'E01S', 'E02R', 'E03R', 'E04R', 'E05R', 'F1'] as const)(
    '%s strikes the soldier before it',
    (id) => {
      const m = of(id);
      const s = bait(m, 5);
      hit(m, 1);
      runSim(12);
      expect(1e6 - s.hp).toBeGreaterThan(30);
      expect(row(m)).toBeGreaterThanOrEqual(0);
    },
  );
  test('falls once, is buried and gives the hall up', () => {
    const crew = [of('U04'), ...MAGES.filter((m) => m.id === 'U04' || m.id === 'U06')];
    const camp = G.camps.find((c) => c.hall === 'arcane-portal');
    for (const m of new Set(crew)) hit(m, 1e6);
    runSim(0.2);
    expect(camp?.left).toBe(0);
    expect(crew.every((m) => m.down)).toBe(true);
    runSim(14);
    expect(MAGES.some((m) => crew.includes(m))).toBe(false);
  });
});

describe('the master', () => {
  const palace = () => G.camps.find((c) => c.hall === 'arcane-palace')?.left;
  test('one blow never carries her past a change; she falls only in her last form, and it is written down', () => {
    const m = of('F1');
    bait(m, 8);
    hit(m, 1);
    for (const [k, share] of LORD_TURNS.entries()) {
      runSim(1);
      hit(m, 1e7);
      expect(Z.hp[row(m)] / m.whole).toBeCloseTo(share, 2);
      runSim(k ? 1 : 0.5);
      hit(m, 1e7);
      expect(Z.hp[row(m)] / m.whole).toBeCloseTo(share, 2);
      runSim(14);
      expect(m.id).toBe(k ? 'S07' : 'S03A');
      expect(Z.rank[row(m)]).toBe(ARCANE_RANK[guardOfMage(m.id)]);
      expect(palace()).toBe(1);
    }
    hit(m, 1e7);
    runSim(0.2);
    expect(m.down).toBe(true);
    expect(palace()).toBe(0);
  });
  test('goes home the witch, whole again', () => {
    const m = of('F1');
    const s = bait(m, 8);
    hit(m, 1);
    runSim(1);
    hit(m, 1e7);
    runSim(14);
    expect(m.id).toBe('S03A');
    s.alive = false;
    SOL.length = 0;
    runSim(60);
    expect([m.id, m.asleep]).toEqual(['F1', true]);
    expect(Z.hp[row(m)]).toBe(m.whole);
  });
});

describe('what the halls lend', () => {
  test('the altar makes our magic stronger, nobody else’s, as long as it is held', () => {
    const k = siteOf('arcane-altar');
    expect(altarBoon(HUMAN)).toBe(1);
    G.scn.own[k] = 1;
    expect(altarBoon(HUMAN)).toBe(ARCANE_BOON.altar);
    expect(altarBoon(FLOW_F)).toBe(1);
  });
  test('the arch sends a man home', () => {
    const k = siteOf('arcane-portal');
    for (const m of [...MAGES]) if (m.key > 0) hit(m, 1e6);
    Z.n = 0;
    G.scn.own[k] = 1;
    const p = LAYER.sites[k];
    const s = uSpawn('guardsman', p.x + 5, p.z + 5, HUMAN);
    expect(command({ t: 'order', kind: 'move', ids: [s.id], x: p.x, z: p.z })).toBe('');
    runSim(9);
    expect(Math.hypot(s.x - CAMP.x, s.z - CAMP.z)).toBeLessThan(12);
  });
  test('a wall of light holds most of a wound back from a friend behind it', () => {
    const s = uSpawn('guardsman', CAMP.x - 12, CAMP.z + 8, HUMAN);
    const wounds = [false, true].map((walled) => {
      if (walled) {
        const { x, z } = s;
        raiseWard({ who: nextId(), f: HUMAN, x, z, yaw: 0, r: 5, half: 1, until: REALM.time + 9, left: 1e4 });
      }
      const i = zSpawn(ZTYPE.fat, s.x, s.z + 1.2);
      zIndex();
      s.hp = 300;
      runSim(4);
      Z.n = i;
      return 300 - s.hp;
    });
    expect(wounds[0]).toBeGreaterThan(5);
    expect(wounds[1]).toBeLessThan(wounds[0] * 0.6);
    expect(WARDS[0].held).toBeGreaterThan(0);
  });
});

test('a fight goes on after a load as it would have, also through the desktop file', () => {
  for (const id of ['F1', 'E04R', 'E05R', 'E03R', 'E01S'] as const) {
    // a save knows a soldier's kind, not a rewritten one
    const s = bait(of(id), 6);
    s.def = UDEF.guardsman;
    hit(of(id), 1);
  }
  runSim(8.3);
  const save = structuredClone(saveGame());
  runSim(5);
  const hash = stateHash();
  loadGame(structuredClone(save));
  runSim(5);
  expect(stateHash()).toBe(hash);
  loadGame(unpackBinary<Save>(packBinary(save)) as Save);
  runSim(5);
  expect(stateHash()).toBe(hash);
});
