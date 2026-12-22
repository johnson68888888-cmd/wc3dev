// Wave growth: one curve for every hostile unit, by the wave it belongs to (data/game.ts WAVE_DEF).
import { expect, test } from 'vitest';
import { ENDLESS, HELL, WAVE_DEF } from '../data/game.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { armorShare } from '../data/units.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { spawnFather } from './father.ts';
import { endlessCrowd, waveArmor, waveDmg, waveHp } from './wave-growth.ts';
import { zDamage } from './zombie-damage.ts';
import { zArmor, zBldPow, zPow } from './zombie-power.ts';
import { Z, zSpawn } from './zombies.ts';

test('the curve starts at 1 on wave 1 and grows by the per-wave rates', () => {
  freshGame();
  expect(waveHp(0)).toBe(1);
  expect(waveHp(1)).toBe(1);
  expect(waveDmg(1)).toBe(1);
  expect(waveHp(5)).toBeCloseTo(1 + 4 * WAVE_DEF.hpPerWave);
  expect(waveDmg(5)).toBeCloseTo(1 + 4 * WAVE_DEF.dmgPerWave);
  expect(waveDmg(5, true)).toBeCloseTo(1 + 4 * WAVE_DEF.bldDmgPerWave);
});

test('a wave zombie grows by its wave; any other by the wave under way when it appears', () => {
  freshGame();
  G.night = false;
  const w = zSpawn(ZTYPE.walker, 10, 10, true, 6);
  expect(Z.mhp[w]).toBeCloseTo(ZT[ZTYPE.walker].hp * waveHp(6));
  expect(zPow(w)).toBeCloseTo(waveDmg(6));
  expect(zBldPow(w)).toBeCloseTo(waveDmg(6, true));
  const early = zSpawn(ZTYPE.walker, 12, 10, false);
  expect(Z.mhp[early]).toBe(ZT[ZTYPE.walker].hp);
  G.wave = 4;
  const late = zSpawn(ZTYPE.walker, 14, 10, false);
  expect(Z.wave[late]).toBe(0);
  expect(Z.mhp[late]).toBeCloseTo(ZT[ZTYPE.walker].hp * waveHp(4));
  expect(zPow(late)).toBeCloseTo(waveDmg(4));
});

test('the king and the hive hero keep their own numbers', () => {
  freshGame();
  G.night = false;
  G.wave = 8;
  const king = zSpawn(ZTYPE.boss, 10, 10, true, 9);
  expect(Z.mhp[king]).toBeCloseTo(ZT[ZTYPE.boss].hp * G.diff);
  const late = spawnFather(20, 20);
  G.wave = 2;
  const early = spawnFather(24, 20);
  expect(Z.mhp[late]).toBeCloseTo(Z.mhp[early]);
  expect(Z.lvl[late]).toBe(0);
});

test('a zombie gains armor by its wave, which every hit but a spell meets', () => {
  freshGame();
  const w = zSpawn(ZTYPE.fat, 10, 10, true, 7);
  expect(zArmor(w)).toBeCloseTo((ZT[ZTYPE.fat].armor ?? 0) + waveArmor(7));
  expect(waveArmor(1)).toBe(0);
  const hp = Z.hp[w];
  zDamage(w, 100, 'chaos');
  expect(hp - Z.hp[w]).toBeCloseTo(100 * armorShare(zArmor(w)));
});

test('endless waves keep growing in strength long after the extra bodies stop', () => {
  newGame(HELL.v, 4, undefined, { ...DEFAULT_RULES, endless: true });
  const full = HELL.waves + ENDLESS.crowd * ENDLESS.period;
  expect(waveHp(full + 60)).toBeGreaterThan(waveHp(full));
  expect(waveDmg(full + 60)).toBeGreaterThan(waveDmg(full));
  expect(endlessCrowd(full + 60)).toBe(endlessCrowd(full));
});
