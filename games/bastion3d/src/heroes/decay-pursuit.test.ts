// Death Aura only draws enemies actually hurt by Decay. Ordinary sight and guard orders still apply.
import { expect, test } from 'vitest';
import { HEROES } from '../data/hero.ts';
import { PERK_VAL } from '../data/skills.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { runSim, toLevel, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { Z, ZSTATE, zIndex, zSpawn } from '../zombies/zombies.ts';

function knight(decay = true): Soldier {
  const { hero } = withHero(HEROES.lichking.unit);
  toLevel(7);
  for (const s of SOL) if (s !== hero) s.alive = false;
  hero.x = -9.5;
  hero.z = 12.5;
  solIndex();
  expect(command({ t: 'halt', kind: 'hold', ids: [hero.id] })).toBe('');
  expect(command({ t: 'learn', skill: 'deathaura' })).toBe('');
  if (decay) expect(command({ t: 'talent', tier: 2, pick: 0 })).toBe('');
  runSim(0.1);
  G.hero.decayNext = 0;
  return hero;
}

test.each([ZTYPE.walker, ZTYPE.runner, ZTYPE.fat])('Decay draws a marching type %d outside normal sight', (type) => {
  const h = knight();
  const i = zSpawn(type, h.x + 16, h.z, true, 5);
  const outside = zSpawn(type, h.x + 20, h.z, true, 5);
  zIndex();
  runSim(0.2);
  expect(Z.hp[i]).toBeLessThan(Z.mhp[i]);
  expect(Z.tgt[i]).toBe(h.slot);
  expect(Z.tgt[outside]).toBe(-1);
  const x = Z.x[i];
  runSim(1);
  expect(Z.x[i]).toBeLessThan(x - 0.2);
  expect(Math.abs(Z.z[i] - h.z)).toBeLessThan(0.4);
});

test('a sleeper hit by Decay remembers its attacker briefly, including across a save', () => {
  const h = knight();
  const i = zSpawn(ZTYPE.walker, h.x + 15, h.z, false);
  zIndex();
  runSim(0.1);
  expect(Z.state[i]).toBe(ZSTATE.active);
  expect(Z.tgt[i]).toBe(h.slot);
  G.hero.decayNext = 30;
  const save = saveGame();
  const finish = () => {
    runSim(0.65);
    expect(Z.tgt[i]).toBe(h.slot);
    runSim(PERK_VAL.deathDecay.slow);
    expect(Z.tgt[i]).toBe(-1);
    return stateHash();
  };
  const end = finish();
  loadGame(save);
  expect(finish()).toBe(end);
});

test('a friendly aura alone cannot pull the horde', () => {
  const h = knight(false);
  const i = zSpawn(ZTYPE.walker, h.x + 16, h.z);
  zIndex();
  runSim(0.7);
  expect(Z.hp[i]).toBe(Z.mhp[i]);
  expect(Z.tgt[i]).toBe(-1);
});

test('a shield already fighting nearby keeps priority and an invisible knight cannot draw pursuit', () => {
  const h = knight();
  const guard = uSpawn('guardsman', h.x + 14, h.z);
  const i = zSpawn(ZTYPE.walker, h.x + 15, h.z);
  zIndex();
  runSim(0.6);
  expect(Z.tgt[i]).toBe(guard.slot);
  guard.alive = false;
  G.hero.st.windwalk = 5;
  runSim(0.7);
  expect(Z.tgt[i]).toBe(-1);
});

test('boss scripts keep control of the King, Father and mountain lord under Decay', () => {
  const h = knight();
  const king = zSpawn(ZTYPE.boss, h.x + 15, h.z);
  const father = zSpawn(ZTYPE.walker, h.x + 15, h.z + 2);
  Z.rank[father] = ZRANK.father;
  const lord = zSpawn(ZTYPE.fat, h.x + 15, h.z - 2);
  Z.rank[lord] = ZRANK.caldera;
  zIndex();
  runSim(0.15);
  for (const i of [king, father, lord]) {
    expect(Z.hp[i]).toBeLessThan(Z.mhp[i]);
    expect(Z.decayUntil[i]).toBe(0);
  }
});

test('repeated hits keep a group engaged and remove the chase when the knight falls', () => {
  const h = knight();
  const pack = Array.from({ length: 9 }, (_, j) =>
    zSpawn(ZTYPE.walker, h.x + 15 + (j % 3), h.z + ((j / 3) | 0) - 1, true, 6),
  );
  zIndex();
  runSim(PERK_VAL.deathDecay.slow + PERK_VAL.deathDecay.tick);
  for (const i of pack) expect(Z.tgt[i]).toBe(h.slot);
  h.alive = false;
  runSim(0.1);
  for (const i of pack) expect(Z.tgt[i]).toBe(-1);
});
