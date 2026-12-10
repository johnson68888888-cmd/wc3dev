// DESIGN.md's tables and rule numbers match the data tables, so the design doc cannot drift from the game.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { costText } from './cost-text.ts';
import { AFFIX_ROLL, STAT_CAP } from './data/affixes.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { BDEF, type BuildingDef, type WeaponStats } from './data/buildings.ts';
import { ARMOR_NAME, ARMOR_TYPES, ATK_NAME, ATTACK_TYPES, BUILDING_ARMOR, dmgMul } from './data/damage.ts';
import { FIRE_POT } from './data/firebearer.ts';
import { DIFFICULTIES, ECO_TICK, FIRST_WAVE, WAVE_DEF, WAVE_GAP, WAVES } from './data/game.ts';
import { HERO, HERO_KINDS, HEROES, type HeroKind, type HeroKindDef } from './data/hero.ts';
import { IDEF } from './data/items.ts';
import { LOOT, LOOT_SRC } from './data/loot.ts';
import { FOREST, GROVES, RELIEF, WATER_GEN } from './data/map.ts';
import { OIL } from './data/oil.ts';
import { Q, QUALITY } from './data/quality.ts';
import { SKILL, SKILL_KEYS } from './data/skills.ts';
import { BURN } from './data/status.ts';
import { ARMOR_K, GARRISON, SOLDIER, UDEF } from './data/units.ts';
import { REPAIR_BASE, UPG, WALL_UP } from './data/upgrades.ts';
import { DAMAGE_FX } from './data/view.ts';
import { BOSS_DEF, FLOW_DEF, ZOMBIE, ZT, ZTYPE } from './data/zombies.ts';
import { itemTip } from './hud/describe.ts';
import { autoTip, skillTip, talentTip } from './hud/skill-text.ts';

const md = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');

/** Body rows of the first table under `## heading`, as trimmed cells. */
function table(heading: string): string[][] {
  const sec = md.split(`\n## ${heading}`)[1]?.split('\n## ')[0] ?? '';
  const rows = sec.split('\n').filter((l) => l.startsWith('|'));
  return rows.slice(2).map((l) =>
    l
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim()),
  );
}
/** The row whose first cell is `name`. */
function row(rows: string[][], name: string): string[] {
  const r = rows.find((c) => c[0] === name);
  if (!r) throw new Error(`DESIGN.md: no row ${name}`);
  return r;
}
const pct = (f: number): string => `${Math.round(f * 100)}%`;
/** '射程 15，伤害 14，0.75 秒' with splash when there is one. */
const weapon = (w: WeaponStats): string =>
  `射程 ${w.minRange ? `${w.minRange}–` : ''}${w.range}，伤害 ${w.dmg}${w.splash ? `，溅射 ${w.splash} 米` : ''}，${w.rate} 秒`;

function checkBuilding(d: BuildingDef): void {
  const [, size, cost, income, other] = row(table('经济'), d.name);
  expect(size).toBe(`${d.w}×${d.w}`);
  expect(cost).toBe(d.gold || d.wood ? costText(d, true) : '—');
  if (d.ig) expect(income).toContain(`+${d.ig} 金`);
  if (d.iw) expect(income).toContain(`+${d.iw} 木`);
  if (d.pop) expect(other).toContain(`+${d.pop} 人口`);
  const gar = d.garrison ? `，驻守 ${d.garrison} 人` : '';
  if (d.range) expect(other).toBe(weapon(d) + gar);
  else if (gar) expect(other).toContain(gar);
  if (d.wall) expect(other).toContain(`${d.hp} 血`);
}

test('DESIGN.md economy table matches BDEF', () => {
  for (const d of Object.values(BDEF)) checkBuilding(d);
  expect(md).toContain(`## 经济（每 ${ECO_TICK} 秒结算）`);
  const saw = row(table('经济'), BDEF.saw.name)[3];
  expect(saw).toBe(
    `${BLD_RULES.sawReach} 米内每 ${BLD_RULES.treesPerWood} 棵树 +1 木（最多 +${BLD_RULES.sawWood}），树不能被两个伐木场共用`,
  );
  expect(row(table('经济'), BDEF.house.name)[4]).toContain(`涌出 ${BLD_RULES.houseZombies} 只行尸`);
});

test('DESIGN.md oil barrel row matches OIL', () => {
  expect(row(table('经济'), BDEF.oil.name)[4]).toContain(
    `${BDEF.oil.hp} 血，着火 ${OIL.fuse} 秒后爆炸：${OIL.r} 米内的僵尸受到 ${OIL.dmg} 点${ATK_NAME[OIL.atk]}伤害并着火`,
  );
});

test('DESIGN.md garrison rules match GARRISON', () => {
  const g = GARRISON;
  expect(md).toContain(
    `走到建筑边 ${g.reach} 米内进入，离开地图但仍占人口。` +
      `每名驻守士兵让建筑射程 +${g.range}、伤害 +${g.dmg}、受到的伤害 −${pct(g.armor)}，并从建筑上用自己的武器射击\n`,
  );
  expect(md).toContain(`\n（射程 +${g.shotRange}）。驻守士兵在建筑楼顶/箭楼垛口可见并朝僵尸瞄准射击`);
});

test('DESIGN.md tech requirements match the requires fields', () => {
  const need = (k: keyof typeof BDEF): string => BDEF[k].name;
  expect(BDEF.ballista.requires).toEqual(['barracks']);
  expect(BDEF.catapult.requires).toEqual(['barracks']);
  expect(UDEF.sniper.requires).toEqual(['tower']);
  expect(UPG.tower?.[1]?.requires).toEqual(['barracks']);
  const [bal, cat, sn, tw] = [BDEF.ballista.name, BDEF.catapult.name, UDEF.sniper.name, BDEF.tower.name];
  expect(md).toContain(
    `${bal}和${cat}需要${need('barracks')}，${sn}需要${need('tower')}，${tw}升 3 级需要${need('barracks')}`,
  );
});

function checkUpgradeRow(
  rows: string[][],
  key: string,
  lv: number,
  l: (typeof UPG)['tower'] extends readonly (infer T)[] | undefined ? T : never,
): void {
  const [, cost, effect] = row(rows, `${BDEF[key as keyof typeof BDEF].name} → ${lv} 级`);
  expect(cost).toBe(costText(l, true));
  expect(effect.startsWith(`${l.hp} 血`)).toBe(true);
  if (l.range) expect(effect).toContain(weapon(l));
  if (l.sawReach) expect(effect).toContain(`${l.sawReach} 米`);
  if (l.ig) expect(effect).toContain(`+${l.ig} 金`);
  if (l.multi) expect(effect).toContain('同时射两个目标');
}

test('DESIGN.md upgrade table and repair rules match UPG / BLD_RULES', () => {
  const rows = table('升级与修理');
  for (const [key, levels] of Object.entries(UPG)) {
    for (const [i, l] of levels.entries()) checkUpgradeRow(rows, key, i + 2, l);
  }
  expect(row(rows, `${BDEF.wall.name} → ${BDEF.swall.name}`)[1]).toBe(`每段 ${costText(WALL_UP, true)}`);
  const R = BLD_RULES;
  expect(md).toContain(`× ${pct(R.repairCost)} × 缺损比例`);
  expect(md).toContain(`max(${R.repairMinT} 秒, 建造时间)`);
  expect(md).toContain(`拆除返还（造价 + 升级花费）的${R.refund === 0.5 ? '一半' : pct(R.refund)}`);
  expect(R.repairHitSpeed).toBe(0.5); // DESIGN.md: 速度减半
  expect(md).toContain(`指挥中心按 ${costText(REPAIR_BASE.cc ?? WALL_UP, true)}计`);
  const fx = DAMAGE_FX;
  expect(md).toContain(`低于 ${pct(R.ignite)} 起火，回到 ${pct(fx.douse)} 以上灭火`);
});

test('DESIGN.md unit table matches UDEF', () => {
  for (const d of Object.values(UDEF)) {
    expect(row(table('单位'), d.name).slice(1)).toEqual([
      costText(d, true),
      `${d.pop}`,
      `${d.hp}`,
      `${d.range}`,
      `${d.dmg} / ${d.rate} 秒`,
      d.flee ? `低于 ${pct(d.flee)} 血` : '不撤退',
    ]);
  }
  const S = SOLDIER;
  expect(md).toContain(
    `因战斗离开岗位超过 ${S.postTol} 米，打完就走回岗位；停止的近战士兵追击离岗位超过 ${S.leash} 米时`,
  );
  expect(md).toContain(`每秒恢复 ${pct(S.restHeal)} 满血，\n恢复到 ${pct(S.restUntil)} 后走回岗位`);
  expect(md).toContain(`攻击移动或停止站岗时会主动冲向 ${S.meleeAcquire} 米内的僵尸`);
  expect(md).toContain(`嘲讽范围（\`taunt\`，${UDEF.guardsman.taunt} 米）内有盾卫`);
  expect(md).toContain(`落点 ${FIRE_POT.r} 米内的僵尸受到溅射伤害并着火（燃烧 ${BURN.dur} 秒）`);
});

test('DESIGN.md attack × armor table and unit types match damage.ts and the unit tables', () => {
  const h = '攻击类型与护甲类型';
  const sec = md.split(`\n## ${h}`)[1]?.split('\n## ')[0] ?? '';
  for (const a of ATTACK_TYPES)
    expect(row(table(h), ATK_NAME[a]).slice(1)).toEqual(ARMOR_TYPES.map((r) => `${dmgMul(a, r)}`));
  for (const d of [...Object.values(UDEF), ...ZT])
    expect(sec).toMatch(new RegExp(`${d.name}[^；\n]* ${ATK_NAME[d.atkType]} / ${ARMOR_NAME[d.armorType]}`));
  expect(sec).toContain(`全部${ARMOR_NAME[BUILDING_ARMOR]}`);
  for (const d of [BDEF.tower, BDEF.ballista]) expect(sec).toContain(`${d.name} ${ATK_NAME[d.atkType ?? 'normal']}`);
  for (const k of ['pierce', 'flare', 'dawn', 'stomp', 'cleave', 'windwalk', 'dash', 'bladestorm'] as const)
    expect(sec).toMatch(new RegExp(`${SKILL[k].name}[^；\n]* ${ATK_NAME[SKILL[k].atkType]}`));
});

test('DESIGN.md hero rules and item table match HERO / IDEF', () => {
  for (const it of Object.values(IDEF))
    expect(row(table('英雄与物品'), it.name).slice(1)).toEqual([`${it.gold} 金`, itemTip(it)]);
  const H = HERO;
  expect(md).toContain(`尸体 ${H.bodyT} 秒后消失`);
  expect(md).toContain(`召唤费用的 ${pct(H.revive)} 复活`);
  expect(md).toContain(`英雄 ${H.xpRange} 米内有僵尸死亡`);
  expect(md).toContain(`经验 = ${H.xpPerHp} × 该僵尸满血；最高 ${H.maxLevel} 级`);
  expect(md).toContain(`每升一级 +${H.perLevel.hp} 血、+${H.perLevel.dmg} 攻击`);
  expect(md).toContain(`背包 ${H.slots} 格：英雄在商店 ${H.shopR} 米内`);
  expect(H.sell).toBe(0.5); // DESIGN.md: 出售返还一半价格
  const u = UDEF.hero;
  expect(md).toContain(
    `英雄基础护甲 ${u.armor}、暴击几率 ${pct(u.crit ?? 0)}（暴击造成 ${u.critMul} 倍伤害）、闪避 ${pct(u.evade ?? 0)}`,
  );
  expect(md).toContain(`护甲 × ${ARMOR_K} / (1 + 护甲 × ${ARMOR_K})`);
  const { ranger: r, sniper: sn } = UDEF;
  expect(md).toContain(`游侠护甲 ${r.armor}；狙击手 ${pct(sn.crit ?? 0)} 几率爆头，造成 ${sn.critMul} 倍伤害`);
  const [run, fat, boss] = [ZT[ZTYPE.runner], ZT[ZTYPE.fat], ZT[ZTYPE.boss]];
  expect(md).toContain(`疾尸闪避 ${pct(run.evade ?? 0)}`);
  expect(md).toContain(`胖尸护甲 ${fat.armor}、尸王护甲 ${boss.armor}`);
});

test('DESIGN.md zombie table and waking rules match ZT / ZOMBIE', () => {
  const rows = table('僵尸');
  const from = [0, WAVE_DEF.runners.from, WAVE_DEF.fats.from];
  for (const [i, t] of ZT.slice(0, 3).entries()) {
    expect(row(rows, t.name).slice(1)).toEqual([
      `${t.hp}`,
      `${t.spd}`,
      `${t.dmg} / ${t.atk} 秒`,
      i ? `第 ${from[i]} 波起` : '一直',
    ]);
  }
  const b = ZT[ZTYPE.boss];
  expect(row(rows, b.name).slice(1)).toEqual([
    `${b.hp}×难度`,
    `${b.spd}`,
    `重砸 ${BOSS_DEF.impactR} 米范围：建筑 ${b.bdmg}、单位 ${b.dmg}`,
    `第 ${WAVES} 波`,
  ]);
  expect(md).toContain(`不足 ${ZOMBIE.wakeFlow} 米、士兵走近 ${ZOMBIE.wakeSoldier} 米以内`);
  expect(md).toContain(`最多每 ${FLOW_DEF.minGap} 秒一次），墙掉血 ${FLOW_DEF.wallHpGap} 秒后重算`);
});

test('DESIGN.md wave rules match the wave tables', () => {
  const W = WAVE_DEF;
  expect(md).toContain(`难度：${DIFFICULTIES.map((d) => `${d.name} ${d.v.toFixed(1)}`).join(' / ')}。`);
  expect(md).toContain(`第 1 波 ${FIRST_WAVE / 60} 分钟，之后每 ${WAVE_GAP} 秒一波`);
  expect(md).toContain(
    `\`(${W.size.base} + ${W.size.perWave}k) × 难度\`，第 k 波僵尸血量 × \`1 + ${W.hpPerWave}(k − 1)\``,
  );
  expect(md).toContain(
    `第 ${WAVES} 波四面同时来袭约 \`${W.size.final} × 难度\` 只 + 尸王。来袭前 ${W.warnBefore} 秒预警`,
  );
  expect(md).toContain(`撑过 ${WAVES} 波尸潮，第 ${WAVES} 波首领`);
});

test('DESIGN.md map rules match the map tables', () => {
  expect(md).toContain(`营地 ${FOREST.clearR} 米内没有树，${GROVES.r} 米处有 ${GROVES.count} 片保底树林`);
  expect(md).toContain(`湖泊（只在低地、营地 ${WATER_GEN.lakeClear} 米外）`);
  expect(md).toContain(`每层高 ${RELIEF.step} 米，营地 ${RELIEF.campR} 米内保持低地`);
});

/** Each hero kind's DESIGN.md skill and talent sections. */
const HERO_SECTIONS: Record<HeroKind, readonly [string, string]> = {
  watcher: ['英雄技能', '天赋'],
  iron: ['铸铁守卫技能', '铸铁守卫天赋'],
  blademaster: ['烈刃剑圣技能', '烈刃剑圣天赋'],
};

test('DESIGN.md hero skill and talent tables match each kind in HEROES', () => {
  for (const kind of HERO_KINDS) {
    const H: HeroKindDef = HEROES[kind];
    const [skillSec, talentSec] = HERO_SECTIONS[kind];
    const skills = table(skillSec);
    for (const k of H.skills) {
      const d = SKILL[k];
      const [, learn, effect] = row(skills, d.name);
      expect(learn).toBe(`${'ult' in d ? '自动领悟' : '技能点'}，${d.learnAt.join(' / ')} 级`);
      expect(effect).toBe(skillTip(k));
    }
    expect(skills.length).toBe(H.skills.length);
    const talents = table(talentSec);
    for (const t of H.talents) {
      const [, a, b] = row(talents, `${t.at} 级`);
      expect([a, b]).toEqual(t.picks.map((p) => `${p.name}：${talentTip(p, H.aura)}`));
    }
    const U = SKILL[H.ult];
    expect(md).toContain(
      `「${U.name}」不花技能点，英雄达到 ${U.learnAt[0]} 级时自动领悟，${U.learnAt[1]} 级时自动强化`,
    );
    expect(md).toContain(`到 ${H.talents.map((t) => t.at).join('、')} 级时各解锁一层天赋`);
  }
  expect(md).toContain(`最高 ${HERO.maxLevel} 级共 ${HERO.maxLevel} 点`);
  expect(md).toContain(`基础护甲 ${UDEF.iron.armor}`);
});

test('DESIGN.md autocast table matches every active skill rule', () => {
  const rows = table('技能自动施放');
  const active = SKILL_KEYS.filter((k) => SKILL[k].use !== 'passive');
  for (const k of active) expect(row(rows, SKILL[k].name)[1]).toBe(autoTip(k));
  expect(rows.length).toBe(active.length);
});

test('DESIGN.md loot rules and tables match QUALITY / LOOT_SRC / LOOT', () => {
  for (const q of QUALITY)
    expect(row(table('装备掉落'), q.grade).slice(1)).toEqual([`×${q.mult}`, `${q.affixes}`, `${q.sell} 金`]);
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
    const cells = [names[k as keyof typeof names], `${+(s.chance * 100).toFixed(1)}%`, `${s.n}`, `+${s.bonus}`];
    expect(src).toContain(`| ${cells.join(' | ')} | ${s.odds.join(' / ')}`);
  }
  expect(md).toContain(`英雄走到装备 ${LOOT.pickR} 米内`);
  expect(md).toContain(`地上 ${LOOT.flyAfter} 秒没捡`);
  expect(md).toContain(`限制在 ${LOOT.lvMin} 到 ${LOOT.lvMax}`);
  const r = AFFIX_ROLL;
  expect(md).toContain(`（${r.lvBase} + ${r.lvStep} × 物品等级）× 品质倍率，再上下浮动 ${pct(r.spread)}`);
  expect(md).toContain(`物品等级 ${LOOT.orangeFrom} 以上才掉橙装`);
  expect(md).toContain(`暴击几率最高 ${pct(STAT_CAP.crit)}，闪避最高 ${pct(STAT_CAP.evade)}`);
  expect(md).toContain(`连续 ${LOOT.pityAfter} 次没出紫装`);
  expect(md).toContain(`第 ${LOOT.orangeNight} 夜起的腐化巨尸，如果这局还没见过橙装，橙装几率 ×${LOOT.orangeBoost}`);
  expect(LOOT.kingFloor).toBe(Q.orange); // DESIGN.md: 最后一件保底橙装
});
