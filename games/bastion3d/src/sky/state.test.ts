// The forge's war in a running match: it strikes whoever its side may strike, soldiers, heroes and buildings as well as
// zombies; bosses keep their feet; and a save taken in the middle of any move goes on as if nothing had happened.
import { beforeEach, describe, expect, it } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { type FormId, isForm, MOVES } from '../data/sky-boss.ts';
import { UNIT_IDS, type UnitId } from '../data/sky-units.ts';
import { TOWER, type TowerId } from '../data/sky-war.ts';
import { UDEF } from '../data/units.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { freeNear, freeNearFp, freshGame, runSim, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { HUMAN, NEUTRAL_F } from '../sim/faction.ts';
import { firm, foesNear } from '../units/foes.ts';
import { type Soldier, uSpawn } from '../units/units.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { blast, inDisc } from './blows.ts';
import type { SkyDrill } from './drills.ts';
import { Emperor } from './emperor.ts';
import { Fighter } from './fighter.ts';
import { FIGHTERS, TOWERS } from './roster.ts';
import { skyReset } from './state.ts';
import { Tower } from './tower.ts';
import { type By, WAR } from './war.ts';

const WILD: By = { f: NEUTRAL_F, who: 0, key: 0, atk: 'normal' };
const OURS: By = { f: HUMAN, who: 0, key: 0, atk: 'normal' };
let [x, z] = [0, 0];
beforeEach(() => {
  freshGame(true, 'off');
  [x, z] = freeNear(0, 34);
});
function guard(dx: number, dz: number, hp = 1e5): Soldier {
  const s = uSpawn('guardsman', x + dx, z + dz, HUMAN);
  s.hp = hp;
  return s;
}
function zombie(dx: number, dz: number): number {
  const i = zSpawn(ZTYPE.walker, x + dx, z + dz);
  Z.hp[i] = Z.mhp[i] = 1e5;
  Z.stun[i] = 60;
  zIndex();
  return Z.id[i];
}
const life = (id: number): number => Z.hp[zRowOf(id, -1)];
function enter(id: UnitId, drill: SkyDrill, f: number): Fighter {
  const w = isForm(id) ? new Emperor(id, x, z, 0, f) : new Fighter(id, x, z, 0, f);
  w.drill = drill;
  FIGHTERS.push(w);
  return w;
}

describe('whom the forge strikes', () => {
  it('a wild one wounds soldiers, the hero and buildings, a hired one zombies, and neither its own', () => {
    const { hero } = withHero();
    const s = guard(1, 1);
    Object.assign(hero, { x: x - 1, z });
    const id = zombie(0, 2);
    const house = placeBuilding('house', ...freeNearFp('house', x + 4, z), true);
    const [was, hp] = [hero.hp, house.hp];
    blast(OURS, x, z, 14, 50);
    expect(life(id)).toBeLessThan(1e5);
    expect([s.hp, hero.hp, house.hp]).toEqual([1e5, was, hp]);
    blast(WILD, x, z, 14, 50);
    expect(s.hp).toBeLessThan(1e5);
    expect(hero.hp).toBeLessThan(was);
    expect(house.hp).toBeLessThan(hp);
  });
  it('every machine and both forms of the emperor beat soldiers when they are wild', () => {
    const all: [UnitId, SkyDrill][] = [
      ...UNIT_IDS.map((id): [UnitId, SkyDrill] => [id, 'skill']),
      ...(Object.keys(MOVES) as FormId[]).map((id): [UnitId, SkyDrill] => [id, 'move1']),
    ];
    for (const [id, drill] of all) {
      skyReset();
      const men = [guard(0, 6), guard(1.5, 7), guard(-1.5, 7), guard(0, 9)];
      enter(id, drill, NEUTRAL_F);
      runSim(9);
      expect(
        men.some((s) => s.hp < 1e5),
        id,
      ).toBe(true);
      for (const s of men) s.alive = false;
    }
  });
  it('bosses and contracted giants keep their feet and their wits', () => {
    const id = zombie(0, 3);
    const i = zRowOf(id, -1);
    Z.rank[i] = ZRANK.caldera;
    Z.stun[i] = 0;
    const giant = uSpawn('abyss-empress', x, z - 3, HUMAN);
    const man = guard(2, 0);
    const at = [Z.x[i], Z.z[i]];
    for (const by of [OURS, WILD]) blast(by, x, z, 9, 1, { push: 5, stun: 3 });
    expect([Z.x[i], Z.z[i], Z.stun[i]]).toEqual([...at, 0]);
    expect([giant.shove, giant.daze]).toEqual([0, 0]);
    expect(firm(id) && firm(-giant.id)).toBe(true);
    expect(man.daze).toBeGreaterThan(0);
    expect(man.shove).toBeGreaterThan(0);
  });
  it('buildings are struck by an area but never chosen as a mark', () => {
    const b = placeBuilding('house', ...freeNearFp('house', x, z), true);
    expect(foesNear(NEUTRAL_F, b.x, b.z, 3).some((q) => q.key < -1e8)).toBe(false);
    expect(inDisc(WILD, b.x, b.z, 3).some((q) => q.key < -1e8)).toBe(true);
    expect(BLD).toContain(b);
  });
});

/** Runs `sec` seconds into a fight, saves, and compares going on with loading and going on. */
function sameAfterLoad(sec: number): void {
  runSim(sec);
  const save = saveGame();
  runSim(5);
  const told = stateHash();
  loadGame(save);
  runSim(5);
  expect(stateHash()).toBe(told);
}
function crowd(): void {
  for (let k = 0; k < 16; k++) zSpawn(ZTYPE.fat, x + (k % 4) * 1.4 - 2, z + 6 + k * 0.5);
  zIndex();
}
describe('a save in the middle of the fight', () => {
  it.each(UNIT_IDS)('goes on with the skill of %s', (id) => {
    crowd();
    enter(id, 'skill', HUMAN);
    if (id === 'U04') guard(2, 0, 10);
    for (let k = 0; k < 60 && !WAR.due.length; k++) runSim(0.25);
    if (id !== 'U04') expect(WAR.due.length + WAR.shots.length).toBeGreaterThan(0);
    sameAfterLoad(0.1);
  });
  const great = (Object.keys(MOVES) as FormId[]).flatMap((form) =>
    MOVES[form].map((m, k) => [form, m.name, m.clip, `move${k + 1}` as SkyDrill] as const),
  );
  it.each(great)('goes on with %s %s', (form, _name, clip, drill) => {
    crowd();
    const f = enter(form, drill, HUMAN) as Emperor;
    f.charge = 4;
    for (let k = 0; k < 80 && !(f.clip === clip && WAR.due.length); k++) runSim(0.25);
    expect(WAR.due.length).toBeGreaterThan(0);
    sameAfterLoad(0.1);
  });
  it('goes on with the crowd in the air', () => {
    crowd();
    enter('J3', 'move3', HUMAN);
    for (let k = 0; k < 80 && !WAR.lifts.length; k++) runSim(0.25);
    expect(WAR.lifts.length).toBeGreaterThan(0);
    sameAfterLoad(0.4);
  });
  it('goes on with the change into the second form', () => {
    crowd();
    const f = enter('J2', 'free', HUMAN);
    f.take(f.hp * 0.7);
    expect(f.clip).toBe('Ascend');
    sameAfterLoad(1);
    expect((FIGHTERS[0] as Emperor).form).toBe('J3');
  });
  it('goes on with all ten towers and everything they have loosed', () => {
    crowd();
    for (const [k, id] of (Object.keys(TOWER) as TowerId[]).entries()) TOWERS.push(new Tower(id, x + k * 2 - 9, z, 0));
    sameAfterLoad(3);
    expect(TOWERS).toHaveLength(10);
  });
});
it('the same fight told twice ends the same', () => {
  const tell = (): string => {
    freshGame(true, 'off');
    [x, z] = freeNear(0, 34);
    crowd();
    enter('J2', 'free', HUMAN);
    enter('U03', 'free', HUMAN);
    TOWERS.push(new Tower('T08', x + 6, z, 0));
    runSim(12);
    return stateHash();
  };
  const first = tell();
  expect(WAR.dealt).toBeGreaterThan(0);
  expect(tell()).toBe(first);
});
it('a new game knows nothing of the last one', () => {
  crowd();
  enter('J2', 'free', HUMAN);
  runSim(4);
  freshGame(true, 'off');
  expect([FIGHTERS.length, WAR.due.length, WAR.time, UDEF.guardsman.hp > 0]).toEqual([0, 0, 0, true]);
});
