// Gear texts built from the data tables: affixes, legendary effects, set bonuses, the item tooltip, forge materials.

import { AFFIX, AFFIX_KEYS, type AffixKey, GEAR, SLOT_NAME, STAT_CAP } from '../data/affixes.ts';
import { FLAMEBLADE, FORGESHIELD, FROSTCROWN, MORNINGSTAR } from '../data/artifact.ts';
import { CURSE, type CurseDef, type CurseKey } from '../data/curses.ts';
import { MAT_KEYS, MATS, type MatCost, type MatKey, UPGRADE } from '../data/forge.ts';
import { BLOODBLADE, SOULBOX } from '../data/growth.ts';
import type { HeroKind } from '../data/hero.ts';
import { type ItemDef, isConsumable } from '../data/items.ts';
import { TREE, type TreeKey } from '../data/legacy.ts';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { QUALITY } from '../data/quality.ts';
import { QUEST, QUESTS, type QuestKey } from '../data/quests.ts';
import { SETS, type SetKey } from '../data/sets.ts';
import { SKILL } from '../data/skills.ts';
import { STONE, STONE_KEYS, type StoneDef, type StoneKey } from '../data/stones.ts';
import { ATTR_NAME } from '../data/vitals.ts';
import { purifyGold } from '../gear/curses.ts';
import {
  affixMul,
  awakened,
  type Gear,
  type GearStats,
  gearLook,
  gearName,
  gearSell,
  gearSlot,
  gearStats,
  gearTitle,
  growthDmg,
} from '../gear/gear.ts';
import { shopDef } from '../gear/pools.ts';
import { setMask, setPieces } from '../gear/sets.ts';
import { heroDef } from '../heroes/hero.ts';
import { heroPrimary } from '../heroes/hero-attrs.ts';
import { G } from '../sim/game-state.ts';
import { gearGain, gearPower } from '../units/power.ts';
import { itemStats, itemUse } from './describe.ts';
import { pctOf } from './format.ts';
import { carriedIcon } from './icons/carried.ts';
import { skillAffixText } from './skill-text.ts';
import type { ItemTip, TipDelta, TipLine, TipLineKind } from './state.ts';

const PCT_AFFIX: ReadonlySet<AffixKey> = new Set(['rate', 'crit', 'evade', 'critMul']);
/** An affix value signed, e.g. '+9', '-0.5' or '+4.5%'; '' when it rounds to nothing. */
function affixNum(k: AffixKey, v: number): string {
  const pct = PCT_AFFIX.has(k);
  const n = pct ? +(v * 100).toFixed(1) : +v.toFixed(2);
  return n === 0 ? '' : `${n > 0 ? '+' : ''}${n}${pct ? '%' : ''}`;
}
/** One rolled affix as text, e.g. '攻击 +9' or '暴击率 +4.5%'. */
const affixText = (k: AffixKey, v: number): string => {
  const name = k === 'main' ? `主属性（${ATTR_NAME[heroPrimary()]}）` : AFFIX[k].name;
  return `${name} ${affixNum(k, v)}${k === 'splash' ? `（${SKILL.cleave.r} 米）` : ''}`;
};

const L = LEGEND;
/** What each legendary effect does, in words. */
const LEGEND_TEXT: Record<LegendKey, string> = {
  quake: `普攻对目标周围 ${SKILL.cleave.r} 米内其他僵尸额外造成 ${L.quake.dmg} 伤害`,
  bastion: `施放盾墙时恢复 ${L.bastion.heal} 生命`,
  tempest: `普攻暴击时闪电跳向 ${L.tempest.r} 米内的 ${L.tempest.jumps} 个僵尸，每跳 ${L.tempest.dmg} 伤害`,
  gale: `烈刃突袭落地时对 ${L.gale.r} 米内僵尸造成 ${L.gale.dmg} 伤害`,
  rime: `普攻减速目标及周围 ${SKILL.cleave.r} 米内僵尸 ${L.rime.slow} 秒，对周围僵尸额外造成 ${L.rime.dmg} 伤害`,
  glacier: `霜冻新星中心 ${L.glacier.r} 米内额外造成 ${L.glacier.dmg} 伤害`,
  thunder:
    `英雄的攻击命中时 ${pctOf(L.thunder.chance)} 几率放出连锁闪电，` +
    `依次跳向 ${L.thunder.r} 米内最近的 ${L.thunder.jumps} 个僵尸，每跳 ${L.thunder.dmg} 伤害`,
  split: `穿刺箭向两侧 ${L.split.angle} 度各多射一支，造成 ${pctOf(L.split.dmg)} 伤害`,
  ember: `火雨结束后原地留下 ${L.ember.dur} 秒火焰地面，每秒 ${L.ember.dps} 伤害`,
  corpse: `英雄击杀的僵尸 ${pctOf(L.corpse.chance)} 几率爆炸，对 ${L.corpse.r} 米内的僵尸造成 ${L.corpse.dmg} 伤害`,
  dawnplate: `破晓冷却减少 ${L.dawnplate.cd} 秒，施放后 ${L.dawnplate.ward} 秒内英雄受到的伤害减少 ${pctOf(1 - L.dawnplate.take)}`,
  cloak: `守夜光环内的士兵每次攻击恢复 ${L.cloak.heal} 生命`,
};
export const legendText = (k: LegendKey): string => LEGEND_TEXT[k];

const S = SETS;
/** What each set gives at two and three distinct pieces, in words. */
const SET_TEXT: Record<SetKey, readonly [string, string]> = {
  hunter: [
    `英雄暴击几率 +${pctOf(S.hunter.crit)}`,
    `英雄暴击时向目标 ${S.hunter.homingR} 米内另一个僵尸射出追踪箭，造成 ${pctOf(S.hunter.homing)} 伤害`,
  ],
  wall: [
    `建筑受到的伤害减少 ${pctOf(1 - S.wall.bldTake)}`,
    `英雄在城墙 ${S.wall.wallR} 米内时，英雄 ${S.wall.armorR} 米内的士兵护甲 +${S.wall.armor}`,
  ],
};
export const setText = (k: SetKey): readonly [string, string] => SET_TEXT[k];

/** What hero kind `kind`'s artifact does (default: the active hero's kind). */
export function artText(kind: HeroKind = G.hero.kind): string {
  if (kind === 'iron') {
    const F = FORGESHIELD;
    return `震地范围 +${F.stompR} 米并点燃僵尸 ${F.burn} 秒；不屈持续 +${F.unbowedDur} 秒，施放时为 ${SKILL.unbowed.r} 米内己方建筑恢复 ${F.mend} 生命`;
  }
  if (kind === 'blademaster') {
    const B = FLAMEBLADE;
    return `剑刃风暴持续 +${B.stormDur} 秒、范围 +${B.stormR} 米；疾风步破隐触发 ${B.novaR} 米烈焰新星并点燃僵尸 ${B.burn} 秒`;
  }
  if (kind === 'lichking') {
    const L = FROSTCROWN;
    return `霜冻新星范围 +${L.novaR} 米、冰冻 +${L.freezeAdd} 秒；冰霜巨龙持续 +${L.wyrmDur} 秒，召唤食尸鬼额外 +${L.extraGhoul} 只`;
  }
  const M = MORNINGSTAR;
  const chain = `击中线上第一只僵尸后再跳 ${M.jumps} 次（${M.r} 米内），每次造成穿刺箭伤害`;
  return `穿刺箭变成连锁闪电：${chain}；破晓眩晕 +${M.stun} 秒`;
}

/** Soul stones in stock, e.g. '火魂石 1 · 铁魂石 2', or '无'. */
export const stonesText = (): string =>
  STONE_KEYS.flatMap((k) => (G.stones[k] ? [`${STONE[k].name} ${G.stones[k]}`] : [])).join(' · ') || '无';
/** What stone kind k gives while socketed. */
export function stoneText(k: StoneKey): string {
  const s: StoneDef = STONE[k];
  if (s.dmg) return `攻击 +${s.dmg}`;
  if (s.hp) return `生命 +${s.hp}`;
  if (s.armor) return `护甲 +${s.armor}`;
  if (s.rate) return `攻速 +${pctOf(1 / s.rate - 1)}`;
  return `暴击率 +${pctOf(s.crit ?? 0)}`;
}

/** Growth gear: what it gained and what is next. */
function growthText(g: Gear): string {
  const B = BLOODBLADE;
  if (awakened(g)) return `已觉醒：攻击 +${B.cap}，英雄普攻按伤害的 ${pctOf(B.steal)} 回血`;
  return `成长：英雄击杀 ${g.grow} / ${B.per * B.cap}，攻击 +${growthDmg(g)}（每 ${B.per} 杀 +1，满 ${B.cap} 觉醒）`;
}
/** The growth rule in words (DESIGN.md). */
export const growthRule = (): string => {
  const B = BLOODBLADE;
  return `穿着时英雄每击杀 ${B.per} 只僵尸攻击 +1，最多 +${B.cap}；满 ${B.per * B.cap} 杀觉醒，英雄普攻按伤害的 ${pctOf(B.steal)} 回血`;
};

/** A soul box's meals so far, e.g. '吞噬 2 / 4：攻击 +4，生命 +60'. */
function soulboxText(g: Gear): string {
  const ate = g.ate ?? [];
  const list = ate.map((a, i) => affixText(a.k, i === g.lock ? a.v * SOULBOX.lockMul : a.v)).join('，');
  const head = awakened(g) ? '已觉醒' : `吞噬 ${ate.length} / ${SOULBOX.max}`;
  return `${head}${list ? `：${list}` : '：在祭坛选中「吞噬」再点击别的装备'}`;
}
/** The soul box rule in words (DESIGN.md, the altar's button). */
export function devourRule(): string {
  const S = SOULBOX;
  const share = [1, 2, 3].map((q) => `${QUALITY[q].grade} ${pctOf(S.share[q])}`).join('、');
  return `在祭坛吞噬别的装备，随机继承它的 1 条词条（${share}），最多 ${S.max} 条；吞满觉醒，最强的一条 ×${S.lockMul}`;
}

/** A quest item's seal or awakening, with progress where it counts. */
function questText(g: Gear): string {
  const k = g.quest as QuestKey;
  if (g.woke) return `已觉醒：词条 ×${QUESTS.mult}`;
  const n = k === 'dawn' && G.night ? `（今夜 ${g.qn ?? 0} / ${QUEST.dawn.need}）` : '';
  return `封印：${QUEST[k].hint}${n}，达成后觉醒（词条 ×${QUESTS.mult}）`;
}

/** What a curse costs the hero, in words. */
export function curseText(k: CurseKey): string {
  const c: CurseDef = CURSE[k];
  if (c.noHeal) return '英雄无法被治疗（药水、破晓、升级、披风都无效）';
  return `英雄每秒失去 ${pctOf(c.drain ?? 0)} 最大生命（最低降到 ${pctOf(c.floor ?? 0)}）`;
}

/** Materials the forge holds, e.g. '铁屑 3 · 奥术尘 1 · 传奇精华 0 · 魂石碎片 0'. */
export const matsText = (): string => MAT_KEYS.map((k) => `${MATS[k]} ${G.mats[k]}`).join(' · ');
/** A material cost, e.g. '铁屑 6、奥术尘 2'. */
export const matCostText = (c: MatCost): string =>
  MAT_KEYS.flatMap((k) => (c[k] ? [`${MATS[k]} ${c[k]}`] : [])).join('、');

/** What one level of legacy talent k adds, e.g. '+50' or '+2%'. */
export const treeStep = (k: TreeKey): string => (TREE[k].per < 1 ? `+${pctOf(TREE[k].per)}` : `+${TREE[k].per}`);

const line = (kind: TipLineKind, text: string, on?: boolean): TipLine =>
  on === undefined ? { kind, text } : { kind, text, on };

/** Set k's lines: name with pieces carried (n/m), each piece (on: carried), both bonuses (on: active). */
function setLines(k: SetKey): TipLine[] {
  const S = SETS[k];
  const mask = setMask(k);
  const n = setPieces(k);
  const [two, three] = setText(k);
  return [
    line('set', `${S.name}（${n}/${S.pieces.length}）`),
    ...S.pieces.map((p, i) => line('set', `· ${p.name}`, ((mask >> i) & 1) === 1)),
    line('set', `2 件：${two}`, n >= 2),
    line('set', `3 件：${three}`, n >= 3),
  ];
}

/**
 * What makes g special: its skill affix (dim until learnt), legend, set, artifact or seal, growth, socket, curse,
 * heirloom.
 */
function specialLines(g: Gear): TipLine[] {
  const out: TipLine[] = [];
  if (g.shop) for (const text of itemStats(shopDef(g.shop))) out.push(line('stat', text));
  if (g.sk) out.push(line('affix', `${skillAffixText(g.sk.k, g.sk.v)} · T${g.sk.t}`, G.hero.skills[g.sk.k] > 0));
  if (g.leg) out.push(line('legend', `传奇：${legendText(g.leg)}`));
  if (g.set) out.push(...setLines(g.set));
  if (g.art) out.push(line('legend', `神器：${artText()}`));
  else if (g.quest) out.push(line('legend', questText(g)));
  if (g.grow !== undefined) out.push(line('legend', growthText(g)));
  else if (g.ate) out.push(line('legend', soulboxText(g)));
  return [...out, ...lowerLines(g)];
}

/** The socket, curse and heirloom lines of g. */
function lowerLines(g: Gear): TipLine[] {
  const out: TipLine[] = [];
  if (g.sock !== undefined)
    out.push(line('socket', g.sock ? `镶嵌：${STONE[g.sock].name}（${stoneText(g.sock)}）` : '镶嵌孔：空'));
  if (g.curse) {
    out.push(line('curse', `诅咒「${CURSE[g.curse].name}」：${curseText(g.curse)}`));
    out.push(line('curse', `不能出售、丢下或分解，Shift+点击 在商店花 ${purifyGold(g)} 金净化`));
  }
  if (g.heir && g.lv < g.heir) out.push(line('flavour', `传承装备：每到夜晚物品等级 +1，最高 ${g.heir} 级`));
  return out;
}

/** Materials for every upgrade from g's level to the top. */
function costToTop(g: Gear): MatCost {
  const sum: Partial<Record<MatKey, number>> = {};
  for (let u = g.up ?? 0; u < UPGRADE.max; u++)
    for (const k of MAT_KEYS) sum[k] = (sum[k] ?? 0) + ((UPGRADE.cost[u] as MatCost)[k] ?? 0);
  return sum;
}

/** Affix i of g as text; with `next`, also what it becomes after one more upgrade ('攻击 +9 → +10'). */
function affixLine(g: Gear, i: number, next: boolean, play: boolean): TipLine {
  const a = g.aff[i];
  const m = affixMul(g);
  const up = g.up ?? 0;
  let text = affixText(a.k, a.v * m);
  if (next) text += ` → ${affixNum(a.k, (a.v * m * (1 + UPGRADE.step * (up + 1))) / (1 + UPGRADE.step * up))}`;
  if (a.t) text += ` · T${a.t}`;
  const capped = play && (a.k === 'crit' || a.k === 'evade') && (heroDef()[a.k] ?? 0) >= STAT_CAP[a.k];
  return capped ? line('need', `${text}（英雄已到上限）`) : line(i ? 'affix' : 'stat', text);
}

/** A cost line: plain when the materials are there, red (need) when not. */
const costLine = (label: string, c: MatCost): TipLine =>
  line(MAT_KEYS.every((k) => G.mats[k] >= (c[k] ?? 0)) ? 'cost' : 'need', `${label}：${matCostText(c)}`);

/** Upgrade mode's lines: the next level's cost and the cost to the top, or that g is at the top. */
function upCosts(g: Gear): TipLine[] {
  const up = g.up ?? 0;
  if (up >= UPGRADE.max) return [line('flavour', `已经强化到最高级 +${UPGRADE.max}`)];
  return [costLine(`强化到 +${up + 1}`, UPGRADE.cost[up]), costLine(`强化到 +${UPGRADE.max} 共需`, costToTop(g))];
}

/** g's tip: title, quality, base, slot and item level, affixes at their effective value (the main one as the base
 *  stat), special lines, price and `hint` (controls). In play (`play`): its power, and against the gear its slot
 *  holds now unless g is that gear. `upgrading` (upgrade mode): each affix after the next level and the costs. */
export function gearTip(g: Gear, hint = '', play = false, upgrading = false): ItemTip {
  const next = upgrading && (g.up ?? 0) < UPGRADE.max;
  const lines = [
    ...g.aff.map((_, i) => affixLine(g, i, next, play)),
    ...specialLines(g),
    ...(upgrading ? upCosts(g) : [line('flavour', g.curse ? '穿上即生效' : `穿上即生效 · 出售 ${gearSell(g)} 金`)]),
  ];
  if (hint) lines.push(line('flavour', hint));
  const base = GEAR[g.base];
  const sub = `${g.set ? '套装' : QUALITY[g.q].grade}${base.name} · ${SLOT_NAME[base.slot]} · 物品等级 ${g.lv}`;
  const tip: ItemTip = { title: gearTitle(g), look: gearLook(g), icon: carriedIcon(g), sub, lines, vs: null };
  if (!play) return tip;
  tip.power = gearPower(g);
  const worn = G.hero.items[gearSlot(g)];
  if (worn === g) return tip;
  const vs = typeof worn === 'object' ? worn : null;
  const name = vs ? `身上的${SLOT_NAME[base.slot]}：${gearName(vs)}` : `空的${SLOT_NAME[base.slot]}栏`;
  tip.vs = { name, rows: vs ? gearDeltas(g, vs) : [], gain: gearGain(g) };
  return tip;
}

/** Stat k as its affix counts it: attack speed as the fraction off seconds per shot. */
const statOf = (s: GearStats, k: AffixKey): number => (k === 'rate' ? 1 - s.rate : s[k]);
/** Per stat, what g changes against vs (signed, affix units); unchanged stats are left out. */
export function gearDeltas(g: Gear, vs: Gear): TipDelta[] {
  const a = gearStats(g);
  const b = gearStats(vs);
  return AFFIX_KEYS.flatMap((k) => {
    const d = statOf(a, k) - statOf(b, k);
    const n = affixNum(k, d);
    return n ? [{ text: `${AFFIX[k].name} ${n}`, good: d > 0 }] : [];
  });
}

/** A shop item's tip: its effects, how it works, `price` and `hint` (why it can't be bought now, or controls). */
export function shopTip(it: ItemDef, price: string, hint: string): ItemTip {
  const lines = [...itemStats(it).map((t) => line('stat', t)), line('flavour', `${itemUse(it)} · ${price}`)];
  if (hint) lines.push(line('flavour', hint));
  return {
    title: it.name,
    look: 'q0',
    icon: carriedIcon(it.key),
    sub: isConsumable(it) ? '消耗品' : '商店物品',
    lines,
    vs: null,
  };
}
