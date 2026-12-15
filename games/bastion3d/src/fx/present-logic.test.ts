// Vitest: which effect and message each simulation event presents, from the data tables.
import { describe, expect, it } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { EVENT_FX, EVENT_PICK, PRESENT } from '../data/event-fx.ts';
import { WAVE_DEF, WAVES } from '../data/game.ts';
import { Q } from '../data/quality.ts';
import { ZTYPE } from '../data/zombies.ts';
import {
  campClearedMsg,
  decalSize,
  discPoint,
  finalAssaultMsg,
  hitFx,
  learnMsg,
  lootMsg,
  nightFallMsg,
  nightWarning,
  riseMsgDue,
  ruinPlan,
  shortfallMsg,
  sideNames,
  tradeMsg,
  trainedMsg,
  wallDustDue,
  waveStartMsg,
  waveWarnMsg,
} from './present-logic.ts';

describe('wave messages', () => {
  it('names the sides from the bit mask', () => {
    expect(sideNames(0b0101)).toBe('东、南');
    expect(sideNames(0b1111)).toBe('东、西、南、北');
    expect(sideNames(0)).toBe('');
  });

  it('an ordinary wave names its sides and size; the last wave comes from everywhere', () => {
    expect(waveStartMsg(2, 40, 0b0010)).toBe('第 2 波「疾尸突袭」从西面来袭（40 只）');
    expect(waveStartMsg(WAVES, 99, 0b0010)).toContain('四面八方 99 只');
    expect(nightWarning(2, 0, false)).toMatchObject({ title: '第 2 波尸潮将至', elites: [], filler: '' });
    expect(nightWarning(7, 3, false).elites).toEqual(['精英疾尸', '撞城巨尸', '剧毒爆囊尸']);
    expect(nightWarning(5, 0, true).elites).toEqual(['腐化巨尸', '撞城巨尸', '剧毒爆囊尸']);
    expect(nightWarning(WAVES, 3, false)).toMatchObject({
      title: '最终尸潮将至',
      elites: ['尸王', '精英疾尸', '撞城巨尸'],
    });
  });

  it('warns warnBefore seconds ahead', () => {
    expect(waveWarnMsg(3)).toBe(`第 3 波尸潮将在 ${WAVE_DEF.warnBefore} 秒后到来`);
    expect(waveWarnMsg(WAVES)).toContain(`${WAVE_DEF.warnBefore} 秒`);
    expect(waveWarnMsg(WAVES)).toContain('最终尸潮');
  });

  it('night falls: the elite hint only when elites join, the last night is its own line', () => {
    expect(nightFallMsg(1, 0)).not.toContain('精英');
    expect(nightFallMsg(1, 3)).toContain('精英');
    expect(nightFallMsg(WAVES, 3)).toBe('最后的长夜降临了……');
  });

  it('the final assault is announced only when someone wakes', () => {
    expect(finalAssaultMsg(0)).toBeNull();
    expect(finalAssaultMsg(12)).toContain('12 只');
  });
});

describe('hit effects', () => {
  it('the boss always bleeds its own way', () => {
    expect(hitFx(1, ZTYPE.boss, false)).toBe(EVENT_FX.bossHit);
    expect(hitFx(1000, ZTYPE.boss, true)).toBe(EVENT_FX.bossHit);
  });

  it('hard hits and crits splash more than ordinary ones', () => {
    expect(hitFx(EVENT_PICK.hardHit, ZTYPE.fat, false)).toBe(EVENT_FX.zombieHit);
    expect(hitFx(EVENT_PICK.hardHit + 1, ZTYPE.fat, false)).toBe(EVENT_FX.zombieHitHard);
    expect(hitFx(1, ZTYPE.fat, true)).toBe(EVENT_FX.zombieHitHard);
  });

  it('decals: fixed for fat and boss, random within range for the rest', () => {
    expect(decalSize(ZTYPE.fat, 0.5)).toBe(EVENT_PICK.decal.fat);
    expect(decalSize(ZTYPE.boss, 0.5)).toBe(EVENT_PICK.decal.boss);
    expect(decalSize(ZTYPE.walker, 0)).toBe(EVENT_PICK.decal.min);
    expect(decalSize(ZTYPE.runner, 1)).toBe(EVENT_PICK.decal.min + EVENT_PICK.decal.range);
  });

  it('flare burns land inside the disc', () => {
    for (const [a, u] of [
      [0, 1],
      [1, 0.3],
      [4, 0.99],
    ]) {
      const [x, z] = discPoint(10, -5, 6, a, u);
      expect(Math.hypot(x - 10, z + 5)).toBeLessThanOrEqual(6 + 1e-9);
    }
    expect(discPoint(10, -5, 6, 0, 1)).toEqual([16, -5]);
  });
});

describe('messages and gating', () => {
  it('soldier-rise message repeats at most once per riseMsgGap', () => {
    expect(riseMsgDue(PRESENT.riseMsgGap, 0)).toBe(false);
    expect(riseMsgDue(PRESENT.riseMsgGap + 0.1, 0)).toBe(true);
    expect(riseMsgDue(0, -99)).toBe(true);
  });

  it('announces drops from lootMsgFrom, in green from purple', () => {
    expect(lootMsg(PRESENT.lootMsgFrom - 1, 'x')).toBeNull();
    expect(lootMsg(PRESENT.lootMsgFrom, '铁剑')).toEqual({
      text: '掉落了铁剑！',
      tone: PRESENT.lootMsgFrom >= Q.purple ? 'good' : '',
    });
    expect(lootMsg(Q.purple, 'x')?.tone).toBe('good');
    expect(lootMsg(Q.blue, 'x')?.tone).toBe('');
  });

  it('wall upgrade puffs: capped per batch and only near the view', () => {
    expect(wallDustDue(0, true)).toBe(true);
    expect(wallDustDue(PRESENT.wallDust, true)).toBe(false);
    expect(wallDustDue(0, false)).toBe(false);
  });

  it('notes a shortfall only when fewer went through than asked', () => {
    expect(shortfallMsg('只升级了', 3, 5, '段')).toBe('资源不足，只升级了 3 / 5 段');
    expect(shortfallMsg('先修理了', 5, 5, '处')).toBeNull();
  });

  it('ruins: big for wide buildings; a house spills zombies, walls and the camp centre stay quiet', () => {
    expect(ruinPlan(BDEF.house, 4).say).toEqual({ text: '民居被攻破，涌出 4 只行尸！', tone: 'warn' });
    expect(ruinPlan(BDEF.wall, 4).say).toBeNull();
    expect(ruinPlan(BDEF.cc, 4).say).toBeNull();
    expect(ruinPlan(BDEF.tower, 4).say?.text).toBe(`${BDEF.tower.name}被摧毁`);
    for (const d of [BDEF.house, BDEF.tower, BDEF.cc]) expect(ruinPlan(d, 0).big).toBe(d.w >= EVENT_PICK.bigW);
  });

  it('plain text builders', () => {
    expect(tradeMsg(true, '药水')).toBe('购买了药水');
    expect(tradeMsg(false, '药水')).toBe('出售了药水');
    expect(trainedMsg('步兵', false)).toBe('步兵训练完成');
    expect(trainedMsg('英雄名', true)).toBe('英雄英雄名已就位');
    expect(learnMsg('H', '闪光', 3, false)).toBe('学会了「闪光」（3 级）');
    expect(learnMsg('H', '黎明', 6, true)).toBe('H领悟了终极技能「黎明」（6 级）');
    expect(campClearedMsg('营地', 50, 20)).toBe('清剿了营地：+50 金币，英雄 +20 经验');
    expect(campClearedMsg('营地', 25, 0)).toBe('清剿了营地：+25 金币');
  });
});
