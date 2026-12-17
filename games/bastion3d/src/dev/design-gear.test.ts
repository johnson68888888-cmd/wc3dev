// DESIGN.md's legend, set and forge sections match data/legend.ts, data/sets.ts, data/forge.ts and the game's texts.

import { expect, test } from 'vitest';
import { AFFIX_ROLL, AFFIX_TIERS, ATTR_ROLL, GEAR, STAT_CAP } from '../data/affixes.ts';
import { FLAMEBLADE, FORGESHIELD, FROSTCROWN, MORNINGSTAR } from '../data/artifact.ts';
import { CODEX } from '../data/codex.ts';
import { CURSE, CURSE_KEYS, CURSED } from '../data/curses.ts';
import { LOOT_CEREMONY } from '../data/event-fx.ts';
import { GEM_VALUES, JEWELS, MATS, type MatCost, REROLL, SALVAGE, SALVAGE_BONUS, UPGRADE } from '../data/forge.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { BLOODBLADE, GROWTH, SOULBOX } from '../data/growth.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { LEGACY, TREE, TREE_KEYS } from '../data/legacy.ts';
import { LEGEND, LEGEND_KEYS } from '../data/legend.ts';
import { LOOT, LOOT_SRC } from '../data/loot.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { QUEST, QUEST_KEYS, QUESTS } from '../data/quests.ts';
import { SET_DROP, SET_KEYS, SETS } from '../data/sets.ts';
import { SKILL_AFFIX, SKILL_AFFIX_ROLL } from '../data/skill-affixes.ts';
import { TRIAL_RULE_KEYS, TRIAL_RULES, TRIALS } from '../data/trials.ts';
import { UDEF } from '../data/units.ts';
import { pctOf } from '../hud/format.ts';
import {
  artText,
  curseText,
  devourRule,
  growthRule,
  legendText,
  matCostText,
  setText,
  treeStep,
} from '../hud/gear-text.ts';
import { skillAffixText } from '../hud/skill-text.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { DESIGN_MD } from './design-doc.ts';

const md = DESIGN_MD;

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

function row(rows: string[][], name: string): string[] {
  const r = rows.find((c) => c[0] === name);
  if (!r) throw new Error(`DESIGN.md: no row ${name}`);
  return r;
}
const pct = (f: number): string => `${Math.round(f * 100)}%`;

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
  expect(md).toContain(`史诗装备另有 ${pctOf(SALVAGE_BONUS[3]?.odds ?? 0)} 几率`);
  expect(SALVAGE_BONUS[2]?.mat).toBe('dust');
  expect(md).toContain(`可强化到 +${UPGRADE.max}，每级所有词条 +${pctOf(UPGRADE.step)}`);
  expect(md).toContain(`花 ${matCostText(REROLL.cost)} 选择一条副词条`);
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

test('jewel effect table covers every grade and slot group', () => {
  const pct = (v: readonly number[]) => `${v.map((x) => Math.round(x * 100)).join('/')}%`;
  expect(table('宝石镶嵌')).toEqual(
    JEWELS.map((row, i) => [
      MATS[row[1]],
      ['一技能伤害 +', '二技能效果 +', '大招冷却 -'][i] + pct(GEM_VALUES.weapon[i]),
      ['力量 +', '敏捷 +', '智力 +'][i] + GEM_VALUES.armor.join('/'),
      ['生命 +', '攻速 +', '暴击 +'][i] + (i ? pct(GEM_VALUES.trinket[i]) : GEM_VALUES.trinket[i].join('/')),
    ]),
  );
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
  expect(md).toContain(`花 ${M.essence} 升品石 + ${M.gold} 金合成一把${QUALITY[M.q].grade}${GEAR[M.base].name}`);
  expect(md).toContain(`携带时${artText('watcher')}`);
  expect(md).toContain(`花 ${F.essence} 升品石 + ${F.gold} 金合成一面${QUALITY[F.q].grade}${GEAR[F.base].name}`);
  expect(md).toContain(`携带时${artText('iron')}`);
  expect(md).toContain(`花 ${B.essence} 升品石 + ${B.gold} 金合成一件${QUALITY[B.q].grade}${GEAR[B.base].name}`);
  expect(md).toContain(`携带时${artText('blademaster')}`);
  expect(md).toContain(`花 ${L.essence} 升品石 + ${L.gold} 金合成一顶${QUALITY[L.q].grade}${GEAR[L.base].name}`);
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

test('DESIGN.md loot rules and tables match QUALITY / LOOT_SRC / LOOT', () => {
  for (const q of QUALITY)
    expect(row(table('装备掉落'), q.grade).slice(1)).toEqual([`T${q.tier}`, `${q.affixes}`, `${q.sell} 金`]);
  for (const [i, T] of AFFIX_TIERS.entries()) expect(md).toContain(`| T${i + 1} | ${T.lo}–${T.hi} | ${T.lv} |`);
  const src = md.split('\n## 装备掉落')[1]?.split('\n## ')[0]?.split('| 来源')[1] ?? '';
  const names = {
    walker: '行尸、疾尸',
    fat: '胖尸',
    camp: '营地守卫',
    chief: '营地首领',
    elite: '夜晚精英',
    midBoss: '腐化巨尸',
    king: '尸王',
  } as const;
  for (const [k, s] of Object.entries(LOOT_SRC)) {
    const cells = [names[k as keyof typeof names], `${+(s.chance * 100).toFixed(2)}%`, `${s.n}`, `+${s.bonus}`];
    const mats = (c: MatCost | undefined): string => (c ? matCostText(c) : '');
    const extra = [mats(s.extra), s.miss ? `没掉装备时 ${mats(s.miss)}` : ''].filter(Boolean).join('，') || '—';
    expect(src).toContain(`| ${cells.join(' | ')} | ${s.odds.slice(1).join(' / ')} | ${extra}`);
  }
  expect(md).toContain(`英雄走到装备 ${LOOT.pickR} 米内`);
  expect(md).toContain('不会自动拾取');
  expect(md).toContain(`限制在 ${LOOT.lvMin} 到 ${LOOT.lvMax}`);
  const r = AFFIX_ROLL;
  expect(md).toContain(`（${r.lvBase} + ${r.lvStep} × 物品等级）× 档位系数`);
  expect(md).toContain(`属性词条：主属性 ${pct(ATTR_ROLL.primary)}，另两项各 ${pct(ATTR_ROLL.other)}`);
  expect(md).toContain(`物品等级 ${LOOT.orangeFrom} 以上才掉橙装`);
  expect(md).toContain(`暴击几率最高 ${pct(STAT_CAP.crit)}，闪避最高 ${pct(STAT_CAP.evade)}`);
  expect(md).toContain(`连续 ${LOOT.pityAfter} 次没出紫装`);
  expect(md).toContain(`第 ${LOOT.orangeNight} 夜起的腐化巨尸，如果这局还没见过橙装，橙装几率 ×${LOOT.orangeBoost}`);
  expect(LOOT.kingFloor).toBe(Q.orange); // DESIGN.md: 最后一件保底橙装
});

test('DESIGN.md skill affix table and odds match data/skill-affixes.ts', () => {
  const rows = HERO_KINDS.flatMap((h) =>
    HEROES[h].skills.map((k) => [UDEF[HEROES[h].unit].name, skillAffixText(k, SKILL_AFFIX[k].v)]),
  );
  expect(table('技能词条')).toEqual(rows);
  expect(md).toContain(`史诗有 ${pct(SKILL_AFFIX_ROLL.purple)} 几率带`);
});
