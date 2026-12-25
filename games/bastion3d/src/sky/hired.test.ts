// The sky forge in the player's pay: who sells whom, how many may serve, and that a hired machine fights, changes form,
// dies and is saved like any soldier.
import { beforeEach, describe, expect, test } from 'vitest';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { reqMissing } from '../buildings/tech.ts';
import { trainingList, trainStep } from '../buildings/train.ts';
import { BDEF } from '../data/buildings.ts';
import { COURT_PACT } from '../data/court-hires.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { SKY_PACT, SKY_TROOPS } from '../data/sky-hires.ts';
import { UNIT, UNIT_IDS } from '../data/sky-units.ts';
import { SKY_EMPEROR, SKY_KEY } from '../data/sky-wild.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, type Soldier, uDamage, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { fighterOf } from './hired.ts';
import { recordEmperor } from './legacy.ts';
import { FIGHTERS } from './roster.ts';

beforeEach(() => {
  newGame(1, 1, { ...MAP_PRESETS.find((p) => p.id === 'mist_highlands')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z, false);
  zIndex();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 9000;
  G.popCap[HUMAN] = 199;
});
const hall = (key: 'mercenaryCamp' | 'lordAltar'): Building =>
  placeBuilding(key, ...freeNearFp(key, CAMP.x + 9, CAMP.z), true);
const order = (b: Building, unit: UnitKey): string => command({ t: 'train', id: b.id, unit });
function holdHive(own: number): void {
  G.scn.own[LAYER.doc?.sites.findIndex((s) => s.appearance === 'sky-hive') ?? -1] = own;
  G.scn.mercenaries = true;
}
/** A zombie that stands still and lasts, `dz` metres before `s`. */
function dummy(s: Soldier, dz: number): number {
  const i = zSpawn(ZTYPE.fat, s.x, s.z + dz);
  Z.hp[i] = Z.mhp[i] = 1e5;
  Z.stun[i] = 90;
  zIndex();
  return Z.id[i];
}
const hire = (key: UnitKey): Soldier => uSpawn(key, CAMP.x - 12, CAMP.z + 8, HUMAN);
const life = (id: number): number => Z.hp[zRowOf(id, -1)];

describe('who sells them', () => {
  test('the hive sells the five small machines while it is held; those hired stay', () => {
    const b = hall('mercenaryCamp');
    expect(trainingList(b)).toEqual([]);
    holdHive(1);
    expect(trainingList(b)).toEqual(SKY_TROOPS);
    const gold = wallet(HUMAN).gold;
    expect(order(b, 'storm-wolf')).toBe('');
    expect(wallet(HUMAN).gold).toBe(gold - UDEF['storm-wolf'].gold);
    trainStep(20);
    holdHive(0);
    expect(order(b, 'storm-wolf')).toBe('cantTrain');
    expect(SOL.filter((s) => s.alive && s.def.key === 'storm-wolf')).toHaveLength(1);
  });

  test('the fallen emperor opens the altar for himself and three elites, one of each', () => {
    expect(reqMissing(HUMAN, BDEF.lordAltar)).toBe('needLord');
    recordEmperor(0, 0);
    expect(reqMissing(HUMAN, BDEF.lordAltar)).toBe('');
    const b = hall('lordAltar');
    expect(trainingList(b)).toEqual(SKY_PACT);
    for (const key of SKY_PACT) {
      expect(order(b, key), key).toBe('');
      expect(order(b, key), key).toContain('uniqueGiant');
    }
    expect(trainingList(b)).not.toContain(COURT_PACT[0]);
  });

  test('a cancelled emperor is paid back, a fallen one may be raised again, an ascended one counts', () => {
    recordEmperor(0, 0);
    const b = hall('lordAltar');
    const gold = wallet(HUMAN).gold;
    expect(order(b, SKY_EMPEROR)).toBe('');
    expect(command({ t: 'cancelTrain', id: b.id, index: 0 })).toBe('');
    expect(wallet(HUMAN).gold).toBe(gold);
    const s = hire('sky-ascended');
    expect(order(b, SKY_EMPEROR)).toContain('uniqueGiant');
    s.alive = false;
    expect(order(b, SKY_EMPEROR)).toBe('');
  });

  test('he costs more than the empress in gold and in room', () => {
    expect(UDEF[SKY_EMPEROR].gold).toBeGreaterThan(UDEF['abyss-empress'].gold);
    expect(UDEF[SKY_EMPEROR].pop).toBeGreaterThan(UDEF['abyss-empress'].pop);
    for (const id of UNIT_IDS) expect(UDEF[SKY_KEY[id]].hp).toBe(UNIT[id].hp);
  });
});

describe('a hired machine', () => {
  test.each(UNIT_IDS)('%s finds its own foe and wounds it', (id) => {
    const s = hire(SKY_KEY[id]);
    const foe = dummy(s, -2); // no trees that way: a foe knocked in among them is out of sight
    runSim(9);
    expect(fighterOf(s)?.id).toBe(id);
    expect(life(foe)).toBeLessThan(1e5 - 100);
    expect(s.alive).toBe(true);
  });

  test('walks where it is sent', () => {
    const s = hire('steel-guard');
    runSim(0.2);
    const [x, z] = [s.x - 8, s.z + 1];
    command({ t: 'order', kind: 'move', ids: [s.id], x, z });
    runSim(8);
    expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(2.5);
    const m = fighterOf(s);
    expect(Math.hypot((m?.x ?? 0) - s.x, (m?.z ?? 0) - s.z)).toBeLessThan(0.5);
  });

  test('strikes harder as a veteran, and falls and is forgotten with its soldier', () => {
    const s = hire('steel-guard');
    s.kills = 500;
    const foe = dummy(s, 2);
    Z.hp[zRowOf(foe, -1)] = 1;
    runSim(5);
    expect(s.def.dmg).toBeGreaterThan(UNIT.U01.dmg);
    dummy(s, 2);
    runSim(4);
    const m = fighterOf(s);
    expect(m?.might).toBeGreaterThan(1.05);
    uDamage(s, 1e9, 'magic');
    runSim(0.2);
    expect(m?.down).toBe(true);
    runSim(20);
    expect(FIGHTERS).not.toContain(m);
  });

  test('the mender mends a wounded machine and a wounded man', () => {
    const s = hire('sky-mender');
    const wolf = uSpawn('storm-wolf', s.x + 2, s.z, HUMAN);
    const man = uSpawn('guardsman', s.x - 2, s.z, HUMAN);
    wolf.hp = 200;
    man.hp = 100;
    runSim(12);
    expect(wolf.hp).toBeGreaterThan(260);
    expect(man.hp).toBeGreaterThan(160);
  });
});

test('holds no post in a building, and does not rise as a zombie', () => {
  const s = hire('storm-wolf');
  const post = placeBuilding('tower', ...freeNearFp('tower', CAMP.x - 9, CAMP.z), true);
  expect(command({ t: 'garrison', id: post.id, ids: [s.id] })).not.toBe('');
  uDamage(s, 1e9, 'magic');
  runSim(20);
  expect(s.alive).toBe(false);
  expect(G.infected).toBe(0);
});

describe('the hired emperor', () => {
  test('a deadly blow makes him change; the soldier is the ascended one, whole; his end writes nothing down', () => {
    const s = hire(SKY_EMPEROR);
    runSim(0.5);
    s.kills = 60;
    uDamage(s, 1e7, 'magic');
    expect(s.alive).toBe(true);
    expect(fighterOf(s)?.clip).toBe('Ascend');
    runSim(1);
    const hp = s.hp;
    uDamage(s, 1e7, 'magic');
    expect(s.hp).toBe(hp);
    runSim(12);
    expect(s.def.key).toBe('sky-ascended');
    expect(s.hp).toBe(s.def.hp);
    expect(s.def.pop).toBe(UDEF[SKY_EMPEROR].pop);
    uDamage(s, 1e9, 'magic');
    expect(s.alive).toBe(false);
    runSim(3);
    expect(G.scn.emperorFell).toBe(0);
  });

  test('never hurts his own side, its buildings or himself with his great moves', () => {
    const s = hire('sky-ascended');
    const men = [2, 4, 6].map((d) => uSpawn('guardsman', s.x + d, s.z + 2, HUMAN));
    const house = placeBuilding('house', ...freeNearFp('house', s.x - 4, s.z), true);
    for (const m of men) m.def = { ...m.def, dmg: 0, spd: 0 };
    dummy(s, 4);
    const at = men.map((m) => [m.x, m.z]);
    runSim(30);
    expect(men.map((m) => m.hp >= m.def.hp)).toEqual([true, true, true]);
    for (const [k, m] of men.entries()) expect(Math.hypot(m.x - at[k][0], m.z - at[k][1])).toBeLessThan(5);
    expect(house.hp).toBe(house.mhp);
  });
});

test('a fight of hired machines goes on after a load as it would have', () => {
  for (const [k, id] of (['J2', 'U08', 'U04', 'U03'] as const).entries())
    uSpawn(SKY_KEY[id], CAMP.x + k * 3 - 4, CAMP.z + 13, HUMAN);
  uDamage(uSpawn('steel-guard', CAMP.x, CAMP.z + 16, HUMAN), 1e9, 'magic');
  for (let k = 0; k < 12; k++) zSpawn(ZTYPE.fat, CAMP.x + (k % 4) * 1.2, CAMP.z + 20 + k * 0.4);
  zIndex();
  runSim(4.3);
  const save = structuredClone(saveGame());
  runSim(5);
  const hash = stateHash();
  loadGame(save);
  runSim(5);
  expect(stateHash()).toBe(hash);
});
