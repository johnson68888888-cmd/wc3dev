// The sunken court in the player's pay: who sells whom, how many may serve, and that a hired one fights, dies and is
// saved like any soldier.
import { beforeEach, expect, test } from 'vitest';
import { BLD, type Building, placeBuilding } from '../buildings/buildings.ts';
import { reqMissing } from '../buildings/tech.ts';
import { trainingList, trainStep } from '../buildings/train.ts';
import { BDEF } from '../data/buildings.ts';
import { COURT_PACT, COURT_TROOPS } from '../data/court-hires.ts';
import { COURT_KEY, COURT_STATS, type CourtId } from '../data/court-wild.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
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
import { SOL, uDamage, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { memberOf, TIDES } from './court.ts';
import { swing } from './foes.ts';

beforeEach(() => {
  newGame(1, 1, { ...MAP_PRESETS.find((p) => p.id === 'harbor_bastion')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z, false);
  zIndex();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 9000;
  G.popCap[HUMAN] = 99;
});
const hall = (key: 'mercenaryCamp' | 'lordAltar'): Building =>
  placeBuilding(key, ...freeNearFp(key, CAMP.x + 9, CAMP.z), true);
const order = (b: Building, unit: UnitKey): string => command({ t: 'train', id: b.id, unit });
function holdTemple(own: number): void {
  G.scn.own[LAYER.doc?.sites.findIndex((s) => s.appearance === 'court-temple') ?? -1] = own;
  G.scn.mercenaries = true;
}
function fellEmpress(): void {
  const m = TIDES.members.find((q) => q.id === 'QE');
  const i = zRowOf(m?.proxy ?? 0, -1);
  zDamage(i, 1e6, 'magic', false, true);
}

test('the temple sells four of the court while it is held, two of each great beast', () => {
  const b = hall('mercenaryCamp');
  expect(trainingList(b)).toEqual([]);
  holdTemple(1);
  expect(trainingList(b)).toEqual(COURT_TROOPS);
  const gold = wallet(HUMAN).gold;
  expect(order(b, 'reef-pincer')).toBe('');
  expect(wallet(HUMAN).gold).toBe(gold - 260);
  expect(order(b, 'reef-pincer')).toBe('');
  expect(order(b, 'reef-pincer')).toContain('unitCap');
  expect(order(b, 'tide-priest')).toBe('');
  holdTemple(0);
  expect(order(b, 'tide-priest')).toBe('cantTrain');
  for (let k = 0; k < 3; k++) trainStep(20);
  expect(SOL.filter((s) => s.alive && s.def.key === 'reef-pincer')).toHaveLength(2);
});

test('the fallen empress opens the altar for herself and the drowned guard, one of each', () => {
  expect(reqMissing(HUMAN, BDEF.lordAltar)).toBe('needLord');
  fellEmpress();
  expect(reqMissing(HUMAN, BDEF.lordAltar)).toBe('');
  const b = hall('lordAltar');
  expect(trainingList(b)).toEqual(COURT_PACT);
  expect(order(b, 'abyss-empress')).toBe('');
  expect(order(b, 'abyss-empress')).toContain('uniqueGiant');
  trainStep(UDEF['abyss-empress'].bt);
  const s = SOL.find((q) => q.alive && q.def.key === 'abyss-empress');
  expect(s?.hp).toBe(COURT_STATS.QE.hp);
  expect(BLD.includes(b)).toBe(true);
});

test('each hired fighter finds its own foes and wounds them by its own rules', () => {
  for (const id of Object.keys(COURT_KEY) as CourtId[]) {
    const s = uSpawn(COURT_KEY[id], CAMP.x, CAMP.z + 14, HUMAN);
    const i = zSpawn(ZTYPE.fat, s.x, s.z + 1.8);
    const at = Z.id[i];
    Z.hp[i] = Z.mhp[i] = 1e5;
    Z.stun[i] = 60;
    zIndex();
    runSim(7);
    expect(memberOf(s)?.id, id).toBe(id);
    const row = zRowOf(at, -1);
    expect(Z.hp[row], id).toBeLessThan(1e5);
    zDamage(row, 1e9, 'magic', false, true);
    uDamage(s, 1e9, 'magic');
    runSim(1);
  }
});

test('a veteran strikes harder, and the fallen are forgotten', () => {
  const s = uSpawn('reef-pincer', CAMP.x, CAMP.z + 14, HUMAN);
  runSim(0.1);
  const m = memberOf(s);
  if (!m) throw Error('nobody joined');
  expect(swing(m)).toBeGreaterThanOrEqual(COURT_STATS.C2.dmg);
  s.kills = 500;
  const plain = s.def.dmg;
  const i = zSpawn(ZTYPE.walker, s.x, s.z + 1.5);
  Z.hp[i] = 1;
  zIndex();
  runSim(4);
  expect(s.def.dmg).toBeGreaterThan(plain);
  uDamage(s, 1e9, 'magic');
  runSim(20);
  expect(TIDES.members).not.toContain(m);
});

test('a fight of hired ones goes on after a load as it would have', () => {
  for (const [k, id] of (['QE', 'HB', 'PB', 'JA'] as const).entries())
    uSpawn(COURT_KEY[id], CAMP.x + k * 2 - 3, CAMP.z + 13, HUMAN);
  uDamage(uSpawn('reef-pincer', CAMP.x, CAMP.z + 16, HUMAN), 1e9, 'magic');
  for (let k = 0; k < 12; k++) zSpawn(ZTYPE.fat, CAMP.x + (k % 4) * 1.2, CAMP.z + 20 + k * 0.4);
  zIndex();
  runSim(3.4);
  expect(TIDES.casts.length).toBeGreaterThan(0);
  const save = saveGame();
  runSim(3);
  const hash = stateHash();
  loadGame(save);
  runSim(3);
  expect(stateHash()).toBe(hash);
});
