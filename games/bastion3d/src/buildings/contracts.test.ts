// Defeat, build, summon and restore on a map where the two world lords coexist.
import { expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { GROVE_PACT, PACT, STAG } from '../data/lords.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { BLOOD_THIRST, STAG_CAST, STAG_CASTS } from '../data/thornwood-skills.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { drainedZombie } from '../thornwood/marks.ts';
import { stagCast, stagStep } from '../thornwood/stag.ts';
import { SOL, uDamage } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { zSpdBreakdown } from '../zombies/zombie-breakdown.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { BLD, bDestroy, placeBuilding } from './buildings.ts';
import { reqMissing } from './tech.ts';
import { keyedTrains, trainingList, trainStep } from './train.ts';

function start() {
  const preset = MAP_PRESETS.find((m) => m.map.seed === 11808);
  if (!preset) throw Error('No plains');
  newGame(1, 1, { ...preset.map, start: 0, spawn: 'center', fog: 'off' });
  wallet(HUMAN).gold = wallet(HUMAN).wood = 5000;
  G.popCap[HUMAN] = 99;
  if (!G.stag || !G.furnace) throw Error('No lords');
  const i = zRowOf(G.stag.wild, -1);
  const j = zRowOf(G.furnace.wild, -1);
  const [x, z] = freeNearFp('lordAltar', CAMP.x + 7, CAMP.z);
  return { i, j, x, z };
}
const defeat = (i: number) => expect(zDamage(i, Z.mhp[i] * 20, 'magic', false, true)).toBe(true);
test('first victory unlocks one altar, including its construction site, and permits rebuilding', () => {
  const { i, x, z } = start();
  const build = { t: 'build', key: 'lordAltar', x, z } as const;
  expect(command(build)).toBe('needLord');
  expect(reqMissing(HUMAN, BDEF.mercenaryCamp)).toBe('needLodge');
  defeat(i);
  expect(command(build)).toBe('');
  const b = BLD.at(-1);
  if (!b) throw Error('No altar');
  expect(b.done).toBe(false);
  expect(command(build)).toBe('oneLordAltar');
  expect(command({ t: 'train', id: b.id, unit: STAG })).toBe('cantTrain');
  bDestroy(b, true);
  expect(reqMissing(HUMAN, BDEF.lordAltar)).toBe('');
});
function summon() {
  const { i, j, x, z } = start();
  defeat(i);
  const b = placeBuilding('lordAltar', x, z, true);
  expect(trainingList(b)).toEqual(GROVE_PACT);
  const train = { t: 'train', id: b.id, unit: STAG } as const;
  expect(command({ ...train, unit: 'caldera' })).toBe('cantTrain');
  expect(command(train)).toBe('');
  expect(command(train)).not.toBe('');
  const hotkey = keyedTrains(b).indexOf(STAG);
  defeat(j);
  expect(trainingList(b)).toEqual([...PACT, ...GROVE_PACT]);
  expect(keyedTrains(b).indexOf(STAG)).toBe(hotkey);
  trainStep(UDEF[STAG].bt);
  const s = SOL[G.stag?.slot ?? -1];
  expect(s.id).toBe(G.stag?.ally);
  expect(command(train)).not.toBe('');
  return { b, s, train };
}
test('both pacts persist and losses reopen only the fallen unit', () => {
  const { b, s, train } = summon();
  const oak = { ...train, unit: 'tomb-oak' } as const;
  expect(command(oak)).toBe('');
  trainStep(UDEF['tomb-oak'].bt);
  expect(SOL.some((a) => a.alive && a.def.key === oak.unit)).toBe(true);
  uDamage(s, 1e6, 'magic');
  expect(command(train)).toBe('');
  expect(command(oak)).not.toBe('');
  const save = saveGame();
  runSim(1);
  const hash = stateHash();
  loadGame(save);
  runSim(1);
  expect(stateHash()).toBe(hash);
  expect(trainingList(BLD[b.id])).toEqual([...PACT, ...GROVE_PACT]);
});
test('the allied stag damages enemies and spares his own guard', () => {
  const { s, train } = summon();
  expect(command({ ...train, unit: 'tomb-oak' })).toBe('');
  trainStep(UDEF['tomb-oak'].bt);
  const guard = SOL.find((a) => a.def.key === 'tomb-oak');
  const c = G.stag;
  if (!guard || !c) throw Error('No grove pact');
  const hp = guard.hp;
  const pack = Array.from({ length: STAG_CASTS[STAG_CAST.bloom].crowd }, (_, k) =>
    zSpawn(ZTYPE.fat, s.x + k * 0.4, s.z + 3),
  );
  const i = pack[0];
  zIndex();
  expect(stagCast(Z.x[i], Z.z[i])).toBe(true);
  expect(c.cast).toBe(STAG_CAST.bloom);
  const before = Z.hp[i];
  for (let n = 0; n < 50; n++) stagStep(c, 0.05);
  expect(Z.hp[i]).toBeLessThan(before);
  expect(guard.hp).toBe(hp);
});

test('the allied aura follows the stag, respects boss immunity and leaves no lingering chill', () => {
  const { s } = summon();
  const i = zSpawn(ZTYPE.fat, s.x + 2, s.z);
  const king = zSpawn(ZTYPE.boss, s.x, s.z + 1);
  expect(drainedZombie(i)).toBe(true);
  expect(drainedZombie(king)).toBe(false);
  const speed = zSpdBreakdown(i).final;
  Z.x[i] += BLOOD_THIRST.radius;
  expect(drainedZombie(i)).toBe(false);
  expect(speed).toBeCloseTo(zSpdBreakdown(i).final * BLOOD_THIRST.spd);
  Z.x[i] = s.x;
  uDamage(s, 1e6, 'magic');
  if (G.stag) stagStep(G.stag, 0.05);
  expect(drainedZombie(i)).toBe(false);
});
