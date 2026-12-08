// Gear texts built from the data tables: affixes, legendary effects, set bonuses, the item tooltip, forge materials.

import { purifyGold } from '../curses.ts';
import { AFFIX, type AffixKey } from '../data/affixes.ts';
import { MORNINGSTAR } from '../data/artifact.ts';
import { CURSE, type CurseDef, type CurseKey } from '../data/curses.ts';
import { MAT_KEYS, MATS, type MatCost } from '../data/forge.ts';
import { BLOODBLADE, SOULBOX } from '../data/growth.ts';
import { TREE, type TreeKey } from '../data/legacy.ts';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { QUALITY } from '../data/quality.ts';
import { QUEST, QUESTS, type QuestKey } from '../data/quests.ts';
import { SETS, type SetKey } from '../data/sets.ts';
import { STONE, STONE_KEYS, type StoneDef, type StoneKey } from '../data/stones.ts';
import { G } from '../game-state.ts';
import { awakened, type Gear, gearName, gearSell, growthDmg } from '../gear.ts';
import { setPieces } from '../sets.ts';
import { pctOf } from './describe.ts';

/** One rolled affix as text, e.g. '攻击 +9' or '暴击率 +4.5%'. */
function affixText(k: AffixKey, v: number): string {
  const pct = k === 'rate' || k === 'crit' || k === 'evade' || k === 'critMul';
  return `${AFFIX[k].name} +${pct ? `${+(v * 100).toFixed(1)}%` : +v.toFixed(2)}`;
}

const L = LEGEND;
/** What each legendary effect does, in words. */
const LEGEND_TEXT: Record<LegendKey, string> = {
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

/** A set piece's set line: name, pieces carried, both bonuses. */
function setLine(k: SetKey): string {
  const [two, three] = setText(k);
  return `。${S[k].name}（${setPieces(k)}/${S[k].pieces.length}）：2 件 ${two}；3 件 ${three}`;
}

/** What the hero's artifact does, e.g. '穿刺箭变成连锁闪电…'. */
export function artText(): string {
  const M = MORNINGSTAR;
  const chain = `击中线上第一只僵尸后再跳 ${M.jumps} 次（${M.r} 米内），每次造成穿刺箭伤害`;
  return `穿刺箭变成连锁闪电：${chain}；破晓眩晕 +${M.stun} 秒`;
}

/** A dropped item's name, affixes (the main one first), legendary effect or set, and sale price. */
export function gearTip(g: Gear): string {
  const aff = g.aff.map((a) => affixText(a.k, a.v)).join('，');
  const leg = g.leg ? `。传奇：${legendText(g.leg)}` : g.set ? setLine(g.set) : '';
  const sock =
    g.sock === undefined ? '' : g.sock ? `。镶嵌：${STONE[g.sock].name}（${stoneText(g.sock)}）` : '。镶嵌孔：空';
  const curse = g.curse
    ? `。诅咒「${CURSE[g.curse].name}」：${curseText(g.curse)}；不能出售、丢下或分解，Shift+点击 在商店花 ${purifyGold(g)} 金净化`
    : '';
  const grow = g.grow !== undefined ? `。${growthText(g)}` : g.ate ? `。${soulboxText(g)}` : '';
  const art = g.art ? `。神器：${artText()}` : g.quest ? `。${questText(g)}` : '';
  const heir = g.heir && g.lv < g.heir ? `。传承装备：每到夜晚物品等级 +1，最高 ${g.heir} 级` : '';
  return `${gearName(g)}：${aff}${leg}${art}${grow}${sock}${curse}${heir}（携带即生效，出售 ${gearSell(g)} 金）`;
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
  if (awakened(g)) return `已觉醒：攻击 +${B.cap}，英雄射击按伤害的 ${pctOf(B.steal)} 回血`;
  return `成长：英雄击杀 ${g.grow} / ${B.per * B.cap}，攻击 +${growthDmg(g)}（每 ${B.per} 杀 +1，满 ${B.cap} 觉醒）`;
}
/** The growth rule in words (DESIGN.md). */
export const growthRule = (): string => {
  const B = BLOODBLADE;
  return `携带时英雄每击杀 ${B.per} 只僵尸攻击 +1，最多 +${B.cap}；满 ${B.per * B.cap} 杀觉醒，英雄射击按伤害的 ${pctOf(B.steal)} 回血`;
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
