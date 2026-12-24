// The last chapter of hell: the father falls to his knees and turns time back, five nests rise, and the match is won
// only when no nest stands and none of the five lives, whichever way that comes about.
import { beforeEach, describe, expect, test } from 'vitest';
import { livingFather } from '../boss/hell.ts';
import { BLD, bDestroy } from '../buildings/buildings.ts';
import { KINDS } from '../data/calamity-nests.ts';
import { REWIND } from '../data/calamity-war.ts';
import { DIFFICULTIES, HELL } from '../data/game.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { ZRANK } from '../data/zombies.ts';
import { cradle, fiendOf, hasten, pass, sealGame } from '../dev/seal-fixture.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { spawnFather } from '../zombies/father.ts';
import { waveClock } from '../zombies/waves.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { breakSeal, calamitiesFree, isOut, lastChapter, siteOf } from './seal.ts';

const strike = (i: number): boolean => zDamage(i, 1e9, 'chaos');
/** The last wave of hell with nobody in it but the father; the king fell long ago. */
function lastWave(): number {
  sealGame(HELL.v);
  G.bossDead = true;
  G.wave = HELL.waves - 1;
  G.nextWave = G.time;
  waveClock();
  G.spawnQ = G.spawnQ.filter((q) => q.elite === ZRANK.father);
  pass(12, () => livingFather() >= 0);
  expect(livingFather()).toBeGreaterThanOrEqual(0);
  return Z.id[livingFather()];
}
const standing = (): number => G.unsealed.cradles.filter((c) => siteOf(c)).length;
function raze(kind: (typeof KINDS)[number]): void {
  const b = siteOf(cradle(kind));
  if (b) bDestroy(b);
}
function slay(kind: (typeof KINDS)[number]): void {
  const c = cradle(kind);
  hasten(c, 5.6);
  pass(20, () => isOut(c) && !fiendOf(c).den);
  fiendOf(c).fall();
  pass(0.2);
}
/** The rows of guards and servants count for nothing here. */
const mop = (): void => {
  for (let i = Z.n - 1; i >= 0; i--) if (Z.wave[i]) strike(i);
};

describe('the father', () => {
  test('kneels instead of dying, out of everybody’s reach, and is dust when five nests have risen', () => {
    const id = lastWave();
    const { gold } = wallet(HUMAN);
    const { kills } = G;
    expect(strike(zRowOf(id, -1))).toBe(false);
    for (let k = 0; k < 20; k++) {
      expect(strike(zRowOf(id, -1))).toBe(false);
      pass(0.1);
    }
    expect(calamitiesFree()).toBe(false);
    expect(G.kills).toBe(kills);
    pass(REWIND.opens - 1.9);
    expect(G.unsealed.by).toBe('father');
    expect(standing()).toBe(5);
    expect(lastChapter()).toBe(true);
    expect(livingFather()).toBeGreaterThanOrEqual(0);
    pass(REWIND.dust - REWIND.opens);
    expect(livingFather()).toBe(-1);
    expect(G.kills).toBe(kills + 1);
    expect(wallet(HUMAN).gold).toBeGreaterThan(gold);
    pass(5);
    expect(G.over).toBe(false);
  });
  test('does the same when the hive was torn down early', () => {
    newGame(HELL.v, 3);
    for (const b of BLD) if (b.def.key === 'nest' || b.def.lair) bDestroy(b);
    strike(zRowOf(G.bossId, -1));
    strike(livingFather());
    expect(G.unsealed.kneels).toBeGreaterThan(0);
    G.spawnQ.length = 0;
    pass(REWIND.dust + 0.2);
    expect(standing()).toBe(5);
    expect(G.over).toBe(false);
  });
});
describe('time turned back', () => {
  test('gives back what was torn down when the seal broke before, but none of those who fell', () => {
    sealGame(HELL.v);
    breakSeal('emperor');
    slay('K24');
    raze('N01');
    pass(0.2);
    expect(standing()).toBe(4);
    const i = spawnFather(10, 40, true);
    G.finalSpawned = G.bossDead = true;
    strike(i);
    pass(REWIND.dust + 0.2);
    expect(KINDS.filter((k) => siteOf(cradle(k)))).toEqual(['N01', 'V12', 'M33', 'R01']);
    pass(30);
    expect(cradle('K24').due).toBe(0);
  });
  test('happens once: called back in an endless match he dies like anybody', () => {
    sealGame(HELL.v);
    G.rules = { ...DEFAULT_RULES, horde: 'off', endless: true };
    strike(spawnFather(10, 40, true));
    pass(REWIND.dust + 0.2);
    expect(standing()).toBe(5);
    expect(strike(spawnFather(10, 40, true))).toBe(true);
    pass(1);
    expect(standing()).toBe(5);
    expect(lastChapter()).toBe(false);
  });
});
describe('the last chapter', () => {
  beforeEach(() => {
    strike(zRowOf(lastWave(), -1));
    pass(REWIND.dust + 0.2);
  });
  test('the first comes within its time, all five within theirs', () => {
    const born: number[] = [];
    pass(REWIND.all + 20, () => {
      for (const c of G.unsealed.cradles) if (c.born && !born.includes(c.born)) born.push(c.born);
      return born.length === 5;
    });
    const at = born.map((t) => t - G.unsealed.rewound);
    expect(at[0]).toBeLessThan(REWIND.first + 3);
    expect(at[0]).toBeGreaterThan(REWIND.first - 3);
    expect(at).toHaveLength(5);
    expect(at[4]).toBeLessThan(REWIND.all + 15);
  });
  test('is won by tearing down every nest', () => {
    for (const k of KINDS) {
      expect(G.over).toBe(false);
      raze(k);
      pass(0.2);
    }
    expect(G.won).toBe(true);
  });
  test('is won by striking down all five, each nest going with its own', () => {
    for (const [n, k] of KINDS.entries()) {
      expect(G.over).toBe(false);
      slay(k);
      expect(standing()).toBe(4 - n);
      mop();
    }
    pass(1);
    expect(G.won).toBe(true);
  });
  test('is won by some of each, and none that fell is bred again', () => {
    raze('M33');
    raze('V12');
    slay('K24');
    slay('R01');
    pass(1);
    expect(standing()).toBe(1);
    expect(G.over).toBe(false);
    slay('N01');
    mop();
    pass(1);
    expect(G.won).toBe(true);
  });
});
describe('a match saved', () => {
  test.each([0.5, 2.9, 3.4, 5.8])('%s s into the rewinding goes on as if it had not been', (after) => {
    strike(zRowOf(lastWave(), -1));
    pass(after);
    const save = structuredClone(saveGame());
    pass(8);
    const told = stateHash();
    loadGame(save, { owned: true });
    pass(8);
    expect(stateHash()).toBe(told);
    expect(standing()).toBe(5);
  });
});
describe('the last wave of the other difficulties, with the seal broken', () => {
  /** One is out, one well on its way, one has just begun; then the last wave comes. */
  function last(diff: number): void {
    sealGame(diff);
    breakSeal('emperor');
    hasten(cradle('K24'), 5.6);
    pass(20, () => isOut(cradle('K24')) && !fiendOf(cradle('K24')).den);
    const [far, near] = [cradle('N01'), cradle('V12')];
    [far.start, far.due] = [G.time - 80, G.time + 20];
    [near.start, near.due] = [G.time - 10, G.time + 90];
    G.finalSpawned = G.bossDead = true;
    pass(0.1);
  }
  test.each([0, 1, 2])('easier than nightmare (%i): what is not out never comes, who is out must fall', (tier) => {
    last(DIFFICULTIES[tier].v);
    expect(G.unsealed.cradles.filter((c) => c.due)).toEqual([]);
    pass(30);
    expect(G.unsealed.cradles.filter((c) => c.who).map((c) => c.kind)).toEqual(['K24']);
    mop();
    pass(0.2);
    expect(G.over).toBe(false);
    fiendOf(cradle('K24')).fall();
    pass(6);
    mop();
    pass(0.2);
    expect(G.won).toBe(true);
  });
  test('nightmare drives out the one that is more than half done, on that share of its life', () => {
    last(DIFFICULTIES[3].v);
    pass(14, () => isOut(cradle('N01')) && !fiendOf(cradle('N01')).den);
    const m = fiendOf(cradle('N01'));
    expect(m.hp / m.full).toBeGreaterThan(0.75);
    expect(m.hp / m.full).toBeLessThan(0.85);
    expect(cradle('V12').who).toBe(0);
    expect(standing()).toBeLessThanOrEqual(2);
    pass(40);
    expect(G.unsealed.cradles.filter((c) => c.who)).toHaveLength(2);
  });
});
