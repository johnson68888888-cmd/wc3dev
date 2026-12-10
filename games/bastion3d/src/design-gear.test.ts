// DESIGN.md's legend, set and forge sections match data/legend.ts, data/sets.ts, data/forge.ts and the game's texts.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CODEX_PAGES } from './codex.ts';
import { GEAR } from './data/affixes.ts';
import { FLAMEBLADE, FORGESHIELD, FROSTCROWN, MORNINGSTAR } from './data/artifact.ts';
import { CODEX } from './data/codex.ts';
import { CURSE, CURSE_KEYS, CURSED } from './data/curses.ts';
import { LOOT_CEREMONY } from './data/event-fx.ts';
import { REROLL, SALVAGE, SALVAGE_SHARD, UPGRADE } from './data/forge.ts';
import { DIFFICULTIES } from './data/game.ts';
import { BLOODBLADE, GROWTH, SOULBOX } from './data/growth.ts';
import { LEGACY, TREE, TREE_KEYS } from './data/legacy.ts';
import { LEGEND, LEGEND_KEYS } from './data/legend.ts';
import { LOOT } from './data/loot.ts';
import { QUALITY } from './data/quality.ts';
import { QUEST, QUEST_KEYS, QUESTS } from './data/quests.ts';
import { SET_DROP, SET_KEYS, SETS } from './data/sets.ts';
import { STONE, STONE_KEYS, STONES } from './data/stones.ts';
import { TRIAL_RULE_KEYS, TRIAL_RULES, TRIALS } from './data/trials.ts';
import { pctOf } from './hud/describe.ts';
import {
  artText,
  curseText,
  devourRule,
  growthRule,
  legendText,
  matCostText,
  setText,
  stoneText,
  treeStep,
} from './hud/gear-text.ts';

const md = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');

/** Body rows of the first table under the heading that starts with `## heading`. */
function table(heading: string): string[][] {
  const sec = md.split(`\n## ${heading}`)[1]?.split('\n## ')[0] ?? '';
  return sec
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2)
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
}

test('DESIGN.md legend table matches LEGEND and the effect texts', () => {
  const rows = table('传奇装备');
  expect(rows.map((r) => r[0])).toEqual(LEGEND_KEYS.map((k) => LEGEND[k].name));
  for (const k of LEGEND_KEYS) {
    const row = rows.find((r) => r[0] === LEGEND[k].name);
    expect(row).toEqual([LEGEND[k].name, GEAR[LEGEND[k].base].name, legendText(k)]);
  }
});

test('DESIGN.md set table and drop odds match SETS / SET_DROP and the bonus texts', () => {
  const rows = table('套装');
  expect(rows).toEqual(
    SET_KEYS.map((k) => [SETS[k].name, SETS[k].pieces.map((p) => p.name).join('、'), ...setText(k)]),
  );
  const C = SET_DROP.chance;
  expect(md).toContain(`营地首领（${pctOf(C.chief)}）、腐化巨尸（${pctOf(C.midBoss)}）和尸王（${pctOf(C.king)}）`);
});

/** Body rows of the n-th table (from 0) under `## heading`. */
function nthTable(heading: string, n: number): string[][] {
  const sec = md.split(`\n## ${heading}`)[1]?.split('\n## ')[0] ?? '';
  const t = sec.split(/\n\n/).filter((b) => b.includes('\n|') || b.startsWith('|'))[n] ?? '';
  return t
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2)
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
}

test('DESIGN.md forge rules and tables match SALVAGE / UPGRADE / REROLL', () => {
  expect(nthTable('锻造', 0)).toEqual(SALVAGE.map((c, q) => [QUALITY[q].grade, matCostText(c)]));
  expect(nthTable('锻造', 1)).toEqual(
    UPGRADE.cost.map((c, i) => [`+${i + 1}`, matCostText(c), pctOf(UPGRADE.odds[i])]),
  );
  expect(md).toContain(`史诗装备另有 ${pctOf(SALVAGE_SHARD.odds)} 几率`);
  expect(QUALITY[SALVAGE_SHARD.q].grade).toBe('史诗');
  expect(md).toContain(`可强化到 +${UPGRADE.max}，每级主词条 +${pctOf(UPGRADE.step)}`);
  expect(md).toContain(`花 ${matCostText(REROLL.cost)} 随机重掷`);
});

test('DESIGN.md legacy rules match LEGACY', () => {
  const L = LEGACY;
  expect(md).toContain(`每撑过一夜 ${L.perNight}，每 ${L.kills} 杀 ${L.perKills}，击杀尸王 ${L.boss}，胜利 ${L.win}`);
  expect(md).toContain(`传承仓库（共 ${L.vaultSlots} 格，每局只能存一件）：物品等级降到 ${L.vaultLv}`);
});

test('DESIGN.md legacy talent table matches TREE', () => {
  expect(table('局外传承')).toEqual(
    TREE_KEYS.map((k) => [TREE[k].name, TREE[k].branch, treeStep(k), TREE[k].cost.join(' / ')]),
  );
});

test('DESIGN.md loot ceremony matches LOOT_CEREMONY', () => {
  expect(QUALITY[LOOT_CEREMONY.from].grade).toBe('史诗');
  expect(md).toContain(`（${LOOT_CEREMONY.flashGap} 秒内只闪一次`);
});

test('DESIGN.md soul stone rules and table match STONE / STONES', () => {
  expect(table('魂石镶嵌')).toEqual(STONE_KEYS.map((k) => [STONE[k].name, stoneText(k)]));
  const D = STONES.drop;
  expect(md).toContain(`史诗装备（含套装件）${pctOf(STONES.purpleSocket)} 带孔`);
  expect(md).toContain(`营地首领 ${pctOf(D.chief)}、腐化巨尸 ${pctOf(D.midBoss)}、尸王必定`);
  expect(D.king).toBe(1);
  expect(md).toContain(`魂石碎片每 ${STONES.fuse} 个自动合成一颗`);
});

test('DESIGN.md cursed gear rules and table match CURSE / CURSED', () => {
  expect(table('诅咒装备')).toEqual(CURSE_KEYS.map((k) => [CURSE[k].name, curseText(k)]));
  const C = CURSED;
  expect(md).toContain(`有 ${pctOf(C.odds)} 几率是诅咒装备`);
  expect(md).toContain(`词条数值 ×${C.mult}`);
  expect(md).toContain(`花 ${C.gold} + ${C.perLv} × 物品等级 金币净化，净化后词条保留诅咒数值的 ${pctOf(C.keep)}`);
});

test('DESIGN.md growth gear rules match BLOODBLADE / GROWTH', () => {
  const D = GROWTH.drop;
  expect(md).toContain(`营地首领掉落的史诗以下装备有 ${pctOf(D.chief)}、腐化巨尸有 ${pctOf(D.midBoss)} 换成成长装备`);
  expect(md).toContain(`一把${QUALITY[BLOODBLADE.q].grade}${GEAR[BLOODBLADE.base].name}`);
  expect(md).toContain(growthRule());
  expect(md).toContain(`${SOULBOX.name}：一个${QUALITY[SOULBOX.q].grade}${GEAR[SOULBOX.base].name}，${devourRule()}`);
  expect(md).toContain(`最多同时携带 ${GROWTH.carry} 件成长装备`);
});

test('DESIGN.md artifact rules match MORNINGSTAR, FORGESHIELD, FLAMEBLADE and FROSTCROWN', () => {
  const M = MORNINGSTAR;
  const F = FORGESHIELD;
  const B = FLAMEBLADE;
  const L = FROSTCROWN;
  expect(F.heroLv).toBe(M.heroLv);
  expect(B.heroLv).toBe(M.heroLv);
  expect(L.heroLv).toBe(M.heroLv);
  expect(md).toContain(`由对应英雄 ${M.heroLv} 级后站在英雄祭坛旁合成`);
  expect(md).toContain(`花 ${M.essence} 传奇精华 + ${M.gold} 金合成一把${QUALITY[M.q].grade}${GEAR[M.base].name}`);
  expect(md).toContain(`携带时${artText('watcher')}`);
  expect(md).toContain(`花 ${F.essence} 传奇精华 + ${F.gold} 金合成一面${QUALITY[F.q].grade}${GEAR[F.base].name}`);
  expect(md).toContain(`携带时${artText('iron')}`);
  expect(md).toContain(`花 ${B.essence} 传奇精华 + ${B.gold} 金合成一件${QUALITY[B.q].grade}${GEAR[B.base].name}`);
  expect(md).toContain(`携带时${artText('blademaster')}`);
  expect(md).toContain(`花 ${L.essence} 传奇精华 + ${L.gold} 金合成一顶${QUALITY[L.q].grade}${GEAR[L.base].name}`);
  expect(md).toContain(`携带时${artText('lichking')}`);
});

test('DESIGN.md quest gear matches QUEST / QUESTS', () => {
  expect(md).toContain(`有 ${pctOf(QUESTS.chance)} 带一个封印条件，达成后觉醒，所有词条 ×${QUESTS.mult}`);
  expect(table('任务觉醒')).toEqual(QUEST_KEYS.map((k) => [k, QUEST[k].hint]));
});

test('DESIGN.md trials match TRIALS', () => {
  const T = TRIALS;
  expect(md).toContain(`以已解锁的最高试炼获胜，解锁下一级试炼，最高 ${T.max} 级`);
  expect(md).toContain(`僵尸生命 +${pctOf(T.hp)}×k，传承碎片 +${pctOf(T.shards)}×k，掉落物品等级 +k`);
  expect(md).toContain(`上限从 ${LOOT.lvMax} 级提高到 ${T.lvCap} 级`);
  expect(DIFFICULTIES.find((d) => d.v === T.fromDiff)?.name).toBe('普通');
  expect(table('试炼')).toEqual(TRIAL_RULE_KEYS.map((k) => [`${TRIAL_RULES[k].at}`, TRIAL_RULES[k].text]));
});

test('DESIGN.md codex matches CODEX / CODEX_PAGES', () => {
  expect(md).toContain(`${CODEX_PAGES.map((p) => p.name).join('、')}三页，每集齐一页奖励 ${CODEX.reward} 传承碎片`);
});
