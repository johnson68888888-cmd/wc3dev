// Garrison: command checks, walking in, the bonus a garrison gives, shots from inside, release on unload and on the
// building's fall, save / hash, allocation per step.
import { simAllocBytes } from '@wc3dev/devtools/bench';
import { expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { LEGION } from '../data/forge.ts';
import { garrisonPerch } from '../data/garrison-slots.ts';
import { TECH_BONUS, TECH_MAX } from '../data/research.ts';
import { SHOTS, towerLift } from '../data/shots.ts';
import { GARRISON, RANKS, SOLDIER, UDEF } from '../data/units.ts';
import { garrisoned, STEP_ALLOC_BUDGET, siegeStep } from '../dev/siege-fixture.ts';
import { dummy, freeNear, freeNearFp, freshGame, openGround, runSim, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { directFlight, PERCH_SOURCE } from '../units/proj-store.ts';
import { P } from '../units/projectiles.ts';
import { rankedDef } from '../units/soldier-rank.ts';
import { popUsed, SOL, type Soldier, uSpawn } from '../units/units.ts';
import { BLD, type Building, bDamage, bDestroy, placeBuilding } from './buildings.ts';
import { setLevel } from './upgrade.ts';

/** A finished tower at a free spot near (12, 0) and `n` rangers standing a few metres from it. */
function towerWith(n: number): { b: Building; list: Soldier[] } {
  freshGame(true);
  const [x, z] = freeNearFp('tower', 12, 0);
  openGround(x, z, (BDEF.tower.range ?? 0) + GARRISON.range * 1.5 + 3);
  const b = placeBuilding('tower', x, z, true);
  const list: Soldier[] = [];
  for (let i = 0; i < n; i++) list.push(uSpawn('ranger', ...freeNear(x - 4 + i, z + 4)));
  return { b, list };
}
const ids = (list: Soldier[]) => list.map((s) => s.id);
/** Orders `list` into b and steps until they are all inside. */
function walkIn(b: Building, list: Soldier[]): void {
  expect(command({ t: 'garrison', ids: ids(list), id: b.id })).toBe('');
  expect(runSim(20, () => b.garN === list.length)).toBe(true);
}

test('garrison and unload refuse with reason codes', () => {
  const { b, list } = towerWith(3);
  expect(command({ t: 'garrison', ids: [], id: b.id })).toBe(why('noSoldier'));
  const house = placeBuilding('house', ...freeNearFp('house', -12, 0), true);
  expect(command({ t: 'garrison', ids: ids(list), id: house.id })).toBe(why('cantGarrison'));
  const site = placeBuilding('tower', ...freeNearFp('tower', 0, 12));
  expect(command({ t: 'garrison', ids: ids(list), id: site.id })).toBe(why('cantGarrison'));
  expect(command({ t: 'garrison', ids: ids(list), id: 9999 as Building['id'] })).toBe(why('cantGarrison'));
  expect(command({ t: 'unload', id: b.id })).toBe(why('garrisonEmpty'));
  walkIn(b, list.slice(0, 2));
  expect(command({ t: 'garrison', ids: [list[2]?.id as Soldier['id']], id: b.id })).toBe(why('garrisonFull'));
});

test('heroes do not garrison', () => {
  const { hero } = withHero();
  const cc = BLD.find((b) => b.def.key === 'cc') as Building;
  expect(command({ t: 'garrison', ids: [hero.id], id: cc.id })).toBe(why('noSoldier'));
});

test('soldiers walk in, leave the map, keep their population and come out on unload', () => {
  const { b, list } = towerWith(2);
  (list[0] as Soldier).hp = 50;
  const pop = popUsed(HUMAN);
  walkIn(b, list);
  const held = list.map((s) => s.hp).sort();
  expect(list.every((s) => !s.alive && !s.dying)).toBe(true);
  expect(popUsed(HUMAN)).toBe(pop);
  expect(command({ t: 'unload', id: b.id })).toBe('');
  expect(b.garN).toBe(0);
  const out = SOL.filter((s) => s.alive && s.def.key === 'ranger');
  expect(out.length).toBe(2);
  expect(out.map((s) => s.hp).sort()).toEqual(held);
  for (const s of out) expect(s.z).toBeGreaterThan(b.z + b.def.w / 2);
});

test('unload with a slot releases only that soldier and preserves the rest', () => {
  const { b, list } = towerWith(2);
  (list[0] as Soldier).hp = 40;
  (list[1] as Soldier).hp = 95;
  walkIn(b, list);
  const hp0 = b.garHp[0] as number;
  const hp1 = b.garHp[1] as number;
  expect(command({ t: 'unload', id: b.id, slot: 2 })).toBe(why('garrisonEmpty'));
  expect(command({ t: 'unload', id: b.id, slot: 0 })).toBe('');
  expect(b.garN).toBe(1);
  expect(b.garHp[0]).toBe(hp1);
  const out = SOL.filter((s) => s.alive && s.def.key === 'ranger');
  expect(out.length).toBe(1);
  expect(out[0]?.hp).toBe(hp0);
});

test('an occupied tower raises the deck, guards and both sources of fire together', () => {
  const { b, list } = towerWith(3);
  G.doctrines.merlon = true;
  setLevel(b, 1);
  walkIn(b, list);
  dummy(b.x + 9, b.z);
  for (const level of [1, 2, 3]) {
    setLevel(b, level);
    expect(b.garN).toBe(3);
    const deck = 3.49 + towerLift(level);
    const posts = list.map((_, i) => garrisonPerch('tower', i, level));
    expect(new Set(posts.map((p) => p.x)).size).toBe(3);
    for (const p of posts) expect(p.y).toBeCloseTo(deck);
    P.n = 0;
    b.cd = 0;
    b.garCd.fill(0);
    runSim(0.05);
    expect(P.n).toBe(4);
    for (let i = 0; i < P.n; i++) expect(P.sy[i]).toBeGreaterThan(deck);
  }
  expect(command({ t: 'unload', id: b.id })).toBe('');
  expect(b.garN).toBe(0);
});

test('a garrison adds range, damage and armor to the building', () => {
  const { b, list } = towerWith(2);
  walkIn(b, list);
  G.night = false;
  // beyond the tower's own range and the rangers' (12 + shotRange), inside the garrisoned tower's
  const far = (BDEF.tower.range ?? 0) + GARRISON.range * 1.5;
  expect(far).toBeGreaterThan(UDEF.ranger.range + GARRISON.shotRange);
  dummy(b.x + far, b.z);
  P.n = 0;
  b.cd = 0;
  runSim(0.05);
  expect(P.n).toBe(1);
  expect(P.dmg[0]).toBe((BDEF.tower.dmg ?? 0) + 2 * GARRISON.dmg);
  const hp = b.hp;
  bDamage(b, 100, 'normal');
  const plain = placeBuilding('tower', ...freeNearFp('tower', 0, -12), true);
  bDamage(plain, 100, 'normal');
  expect(hp - b.hp).toBeCloseTo((plain.mhp - plain.hp) * (1 - 2 * GARRISON.armor));
});

test.each(['sniper', 'firebearer', 'ranger'] as const)('%s keeps its release style and garrison speed', (key) => {
  const { b } = towerWith(0);
  walkIn(b, [uSpawn(key, ...freeNear(b.x - 4, b.z + 4))]);
  dummy(b.x + UDEF[key].range - 1, b.z);
  P.n = 0;
  b.cd = 1;
  b.garCd.fill(0);
  runSim(0.05);
  expect(P.n).toBe(1);
  expect(P.own[0]).toBe(PERCH_SOURCE[key === 'ranger' ? 'arrow' : key]);
  const shot = key === 'sniper' ? SOLDIER.sniperShot : key === 'ranger' ? SOLDIER.rangerShot : SHOTS.arrow;
  expect(P.spd[0]).toBe(shot.spd);
  expect(directFlight(0)).toBe(key !== 'firebearer');
  expect(P.dmg[0]).toBe(UDEF[key].dmg);
});

test('soldiers inside fire their own weapon from the building', () => {
  const { b, list } = towerWith(2);
  walkIn(b, list);
  G.night = false;
  dummy(b.x + UDEF.ranger.range + GARRISON.shotRange - 1, b.z);
  P.n = 0;
  b.cd = 1;
  b.garCd.fill(0);
  runSim(0.05);
  expect(P.n).toBe(2);
  for (let i = 0; i < P.n; i++) expect(P.dmg[i]).toBe(UDEF.ranger.dmg);
});

test('garrisoned soldiers keep their forged damage, speed and weapon choice', () => {
  const { b, list } = towerWith(1);
  walkIn(b, list);
  G.tech.weapon = TECH_MAX;
  G.spec.weapon = 1;
  G.legion.dmg = G.legion.speed = 1;
  dummy(b.x + UDEF.ranger.range, b.z);
  P.n = 0;
  b.cd = 1;
  b.garCd.fill(0);
  runSim(0.05);
  expect(P.dmg[0]).toBeCloseTo(UDEF.ranger.dmg * (1 + LEGION.dmg) * (1 + TECH_BONUS.weaponDmg[TECH_MAX - 1]));
  expect(b.garCd[0]).toBeCloseTo(UDEF.ranger.rate / (1 + LEGION.speed) / (1 + TECH_BONUS.speed) - 0.05);
});

test('a ranked soldier inside fires with its rank bonuses', () => {
  const { b, list } = towerWith(1);
  (list[0] as Soldier).kills = RANKS[0].kills;
  walkIn(b, list);
  G.night = false;
  dummy(b.x + UDEF.ranger.range + GARRISON.shotRange - 1, b.z);
  P.n = 0;
  b.cd = 1;
  b.garCd.fill(0);
  runSim(0.05);
  expect(P.n).toBe(1);
  expect(P.dmg[0]).toBe(rankedDef(UDEF.ranger, 1).dmg);
  expect(P.dmg[0]).toBeGreaterThan(UDEF.ranger.dmg);
});

test('a fallen building lets its garrison out, as does demolishing it', () => {
  const { b, list } = towerWith(2);
  walkIn(b, list);
  bDestroy(b);
  runSim(0.05);
  expect(b.garN).toBe(0);
  expect(SOL.filter((s) => s.alive && s.def.key === 'ranger').length).toBe(2);
  const t = towerWith(1);
  walkIn(t.b, t.list);
  expect(command({ t: 'demolish', id: t.b.id })).toBe('');
  runSim(0.05);
  expect(SOL.filter((s) => s.alive && s.def.key === 'ranger').length).toBe(1);
});

test('save and hash carry the garrison; a loaded game continues the same', () => {
  const { b, list } = towerWith(2);
  walkIn(b, list);
  const save = saveGame();
  const hash = stateHash();
  runSim(2);
  const after = saveGame();
  const afterHash = stateHash();
  loadGame(save);
  expect(stateHash()).toBe(hash);
  const inside = BLD[b.id] as Building;
  expect(inside.garN).toBe(2);
  runSim(2);
  expect(stateHash()).toBe(afterHash);
  expect(saveGame().bld).toEqual(after.bld);
  inside.garHp[0] = (inside.garHp[0] as number) - 1;
  expect(stateHash()).not.toBe(afterHash);
});

test('a siege step with full garrisons allocates almost nothing', () => {
  garrisoned();
  for (let i = 0; i < 120; i++) siegeStep();
  const slots = BLD.filter((b) => b.alive && b.def.garrison);
  expect(slots.length).toBeGreaterThan(0);
  for (const b of slots) expect(b.garN).toBe(b.def.garrison);
  const a = simAllocBytes({
    module: 'games/bastion3d/src/dev/siege-fixture.ts',
    setup: 'garrisoned',
    step: 'siegeStep',
  });
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 120_000);
