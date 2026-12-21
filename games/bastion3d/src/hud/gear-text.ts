// Gear texts built from the data tables: affixes, legendary effects, set bonuses, the item tooltip, forge materials.

import { AFFIX, AFFIX_KEYS, type AffixKey, GEAR, SLOT_NAME, STAT_CAP } from '../data/affixes.ts';
import { FLAMEBLADE, FORGESHIELD, FROSTCROWN, MORNINGSTAR } from '../data/artifact.ts';
import { AWAKENING, WAVE } from '../data/awakening.ts';
import { MAT_KEYS, MATS, type MatCost, type MatKey, UPGRADE } from '../data/forge.ts';
import { BLOODBLADE, SOULBOX } from '../data/growth.ts';
import type { HeroKind } from '../data/hero.ts';
import { type ItemDef, isConsumable } from '../data/items.ts';
import { TREE, type TreeKey } from '../data/legacy.ts';
import { jewelText } from '../gear/gems.ts';
import { socketCount } from '../gear/jewels.ts';
import { effective, finalTier, scalesWithBlow, slotLevel } from '../gear/upgrade.ts';
import { legendText } from './legend-text.ts';

export { legendText } from './legend-text.ts';

import { QUALITY } from '../data/quality.ts';
import { SETS, type SetKey } from '../data/sets.ts';
import { SKILL } from '../data/skills.ts';
import { ATTR_NAME } from '../data/vitals.ts';
import {
  awakened,
  effectiveValue,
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
import { wornSkill } from '../gear/skill-gear.ts';
import { heroDef } from '../heroes/hero.ts';
import { heroPrimary } from '../heroes/hero-attrs.ts';
import { t } from '../i18n/t.ts';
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
export const bloodLabel = {
  temper: t`淬火 · 一条词条升至 T1`,
  grow: t`增生 · 新增一条词条`,
  wound: t`反噬 · 受到伤害 +8%，可花 3 颗铭刻石洗去`,
  wither: t`反噬 · 生命恢复 -50%，可花 3 颗铭刻石洗去`,
  washed: t`已洗去反噬 · 保留增生`,
};
export const affixText = (k: AffixKey, v: number): string => {
  const name = k === 'main' ? t`主属性（${ATTR_NAME[heroPrimary()]}）` : AFFIX[k].name;
  return `${name} ${affixNum(k, v)}${k === 'splash' ? t`（${SKILL.cleave.r} 米）` : ''}`;
};

const S = SETS;
/** What each set gives at two and three distinct pieces, in words. */
const SET_TEXT: Record<SetKey, readonly [string, string]> = {
  wind: [t`英雄攻速 +10%`, t`疾风步破隐或剑刃风暴首击，向目标 4 米内另一敌人追加一次 50% 普攻伤害的风刃`],
  winter: [t`召唤物受伤减少 15%`, t`召唤物命中后 2 秒内，该敌人受到骑士及其召唤物的伤害 +10%，刷新不叠加`],
  hunter: [
    t`英雄暴击几率 +${pctOf(S.hunter.crit)}`,
    t`英雄暴击时向目标 ${S.hunter.homingR} 米内另一个僵尸射出追踪箭，造成 ${pctOf(S.hunter.homing)} 伤害`,
  ],
  wall: [
    t`建筑受到的伤害减少 ${pctOf(1 - S.wall.bldTake)}`,
    t`英雄在城墙 ${S.wall.wallR} 米内时，英雄 ${S.wall.armorR} 米内的士兵护甲 +${S.wall.armor}`,
  ],
};
export const setText = (k: SetKey): readonly [string, string] => SET_TEXT[k];

/** What hero kind `kind`'s artifact does (default: the active hero's kind). */
export function artText(kind: HeroKind = G.hero.kind): string {
  if (kind === 'iron') {
    const F = FORGESHIELD;
    const stomp = t`震地范围 +${F.stompR} 米并点燃僵尸 ${F.burn} 秒`;
    return t`${stomp}；不屈持续 +${F.unbowedDur} 秒，施放时为 ${SKILL.unbowed.r} 米内己方建筑恢复 ${F.mend} 生命`;
  }
  if (kind === 'blademaster') {
    const B = FLAMEBLADE;
    return t`剑刃风暴持续 +${B.stormDur} 秒、范围 +${B.stormR} 米；疾风步破隐触发 ${B.novaR} 米烈焰新星并点燃僵尸 ${B.burn} 秒`;
  }
  if (kind === 'lichking') {
    const L = FROSTCROWN;
    return t`霜冻新星范围 +${L.novaR} 米、冰冻 +${L.freezeAdd} 秒；冰霜巨龙持续 +${L.wyrmDur} 秒，召唤食尸鬼额外 +${L.extraGhoul} 只`;
  }
  const M = MORNINGSTAR;
  const chain = t`击中线上第一只僵尸后再跳 ${M.jumps} 次（${M.r} 米内），每次造成穿刺箭伤害`;
  return t`穿刺箭变成连锁闪电：${chain}；破晓眩晕 +${M.stun} 秒`;
}

/** Growth gear: what it gained and what is next. */
function growthText(g: Gear): string {
  const B = BLOODBLADE;
  if (awakened(g)) return t`已觉醒：攻击 +${B.cap}，英雄普攻按伤害的 ${pctOf(B.steal)} 回血`;
  return t`成长：英雄击杀 ${g.grow} / ${B.per * B.cap}，攻击 +${growthDmg(g)}（每 ${B.per} 杀 +1，满 ${B.cap} 觉醒）`;
}
/** The growth rule in words (DESIGN.md). */
export const growthRule = (): string => {
  const B = BLOODBLADE;
  return t`穿着时英雄每击杀 ${B.per} 只僵尸攻击 +1，最多 +${B.cap}；满 ${B.per * B.cap} 杀觉醒，英雄普攻按伤害的 ${pctOf(B.steal)} 回血`;
};

/** A soul box's meals so far, e.g. '吞噬 2 / 4：攻击 +4，生命 +60'. */
function soulboxText(g: Gear): string {
  const ate = g.ate ?? [];
  const list = ate.map((a, i) => affixText(a.k, i === g.lock ? a.v * SOULBOX.lockMul : a.v)).join(t`，`);
  const head = awakened(g) ? t`已觉醒` : t`吞噬 ${ate.length} / ${SOULBOX.max}`;
  return `${head}${list ? t`：${list}` : t`：在祭坛选中「吞噬」再点击别的装备`}`;
}
/** The soul box rule in words (DESIGN.md, the altar's button). */
export function devourRule(): string {
  const S = SOULBOX;
  const share = [1, 2, 3].map((q) => `${QUALITY[q].grade} ${pctOf(S.share[q])}`).join(t`、`);
  return t`在祭坛吞噬别的装备，随机继承它的 1 条词条（${share}），最多 ${S.max} 条；吞满觉醒，最强的一条 ×${S.lockMul}`;
}

/** Materials the forge holds, e.g. '精铁 3 · 铭刻石 1 · 升品石 0'. */
export const matsText = (): string =>
  MAT_KEYS.slice(0, 3)
    .map((k) => `${MATS[k]} ${G.mats[k]}`)
    .join(' · ');
/** A material cost, e.g. '精铁 6、铭刻石 2'. */
export const matCostText = (c: MatCost): string =>
  MAT_KEYS.flatMap((k) => (c[k] ? [`${MATS[k]} ${c[k]}`] : [])).join(t`、`);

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
    line('set', t`${S.name}（${n}/${S.pieces.length}）`),
    ...S.pieces.map((p, i) => line('set', `· ${p.name}`, ((mask >> i) & 1) === 1)),
    line('set', t`2 件：${two}`, n >= 2),
    line('set', t`3 件：${three}`, n >= 3),
  ];
}

/**
 * What makes g special: its skill affix (dim until learnt), legend, set, artifact or seal, growth, socket,
 * heirloom.
 */
function specialLines(g: Gear): TipLine[] {
  const out: TipLine[] = [];
  if (g.shop) for (const text of itemStats(shopDef(g.shop))) out.push(line('stat', text));
  if (g.sk)
    out.push(
      line(
        'affix',
        `${skillAffixText(g.sk.k, wornSkill(g, g.sk))} · T${finalTier(g, g.sk)}`,
        G.hero.skills[g.sk.k] > 0,
      ),
    );
  if (g.blood)
    out.push(line(g.blood === 'wound' || g.blood === 'wither' ? 'need' : 'legend', t`血铸 · ${bloodLabel[g.blood]}`));
  if (g.leg) out.push(line('legend', t`传奇：${legendText(g.leg)}`));
  if (g.set) out.push(...setLines(g.set));
  if (g.art) out.push(line('legend', t`神器：${artText()}`));
  if (g.grow !== undefined) out.push(line('legend', growthText(g)));
  else if (g.ate) out.push(line('legend', soulboxText(g)));
  return [...out, ...lowerLines(g)];
}

/** The socket and heirloom lines of g. */
function lowerLines(g: Gear): TipLine[] {
  const out: TipLine[] = [];
  for (let i = 0; i < socketCount(g); i++) {
    const j = g.holes?.[i];
    out.push(line('socket', t`宝石孔 ${i + 1} · ${j ? jewelText(g, j) : t`空`}`));
  }
  if (g.heir && g.lv < g.heir) out.push(line('flavour', t`传承装备：每到夜晚物品等级 +1，最高 ${g.heir} 级`));
  return out;
}

/** Materials for every upgrade from g's level to the top. */
function costToTop(g: Gear): MatCost {
  const sum: Partial<Record<MatKey, number>> = {};
  for (let u = slotLevel(g); u < UPGRADE.max; u++)
    for (const k of MAT_KEYS) sum[k] = (sum[k] ?? 0) + ((UPGRADE.cost[u] as MatCost)[k] ?? 0);
  return sum;
}

/** Affix i of g as text; with `next`, also what it becomes after one more upgrade ('攻击 +9 → +10'). */
function affixLine(g: Gear, i: number, next: boolean, play: boolean): TipLine {
  const a = g.aff[i];
  const up = slotLevel(g);
  const scaled = t`普攻伤害的 ${WAVE.splash * 100}%`;
  let text = scalesWithBlow(g, a)
    ? t`近战溅射 ${scaled}（${SKILL.cleave.r} 米）`
    : affixText(a.k, effectiveValue(g, a, i));
  if (next && !scalesWithBlow(g, a))
    text += ` → ${scalesWithBlow(g, a, up + 1) ? scaled : affixNum(a.k, effectiveValue(g, a, i, up + 1))}`;
  if (a.t) text += ` · T${finalTier(g, a)}`;
  const capped = play && (a.k === 'crit' || a.k === 'evade') && (heroDef()[a.k] ?? 0) >= STAT_CAP[a.k];
  return capped ? line('need', t`${text}（英雄已到上限）`) : line(i ? 'affix' : 'stat', text);
}

/** A cost line: plain when the materials are there, red (need) when not. */
const costLine = (label: string, c: MatCost): TipLine =>
  line(MAT_KEYS.every((k) => G.mats[k] >= (c[k] ?? 0)) ? 'cost' : 'need', t`${label}：${matCostText(c)}`);

/** Upgrade mode's lines: the next level's cost and the cost to the top, or that g is at the top. */
function upCosts(g: Gear): TipLine[] {
  const up = slotLevel(g);
  if (up >= UPGRADE.max) return [line('flavour', t`已经强化到最高级 +${UPGRADE.max}`)];
  return [costLine(t`强化到 +${up + 1}`, UPGRADE.cost[up]), costLine(t`强化到 +${UPGRADE.max} 共需`, costToTop(g))];
}

function weaponLine(g: Gear, lines: TipLine[]): void {
  if (gearSlot(g) === 0 && UPGRADE.caps[g.q] >= UPGRADE.max) {
    const k = G.hero.kind;
    const a = AWAKENING[k];
    const area = k === 'watcher' ? t`分射` : k === 'blademaster' ? t`前方剑气` : t`冲击波`;
    const active = effective(g) >= UPGRADE.max;
    const title = `+${UPGRADE.max} ${a.name}${active ? t`（已觉醒）` : ''}`;
    lines.push(
      line(
        active ? 'stat' : 'flavour',
        t`${title} · ${area} ${a.r} 米内最多 ${WAVE.targets} 个额外目标，各受 ${a.pct * 100}% 普攻伤害`,
      ),
    );
  }
}
/** g's tip: title, quality, base, slot and item level, affixes at their effective value (the main one as the base
 *  stat), special lines, price and `hint` (controls). In play (`play`): its power, and against the gear its slot
 *  holds now unless g is that gear. `upgrading` (upgrade mode): each affix after the next level and the costs. */
export function gearTip(g: Gear, hint = '', play = false, upgrading = false): ItemTip {
  const next = upgrading && slotLevel(g) < UPGRADE.max;
  const lines = [
    ...g.aff.map((_, i) => affixLine(g, i, next, play)),
    ...specialLines(g),
    ...(upgrading ? upCosts(g) : [line('flavour', t`穿上即生效 · 出售 ${gearSell(g)} 金`)]),
  ];
  if (play && !g.shop) lines.push(line('flavour', t`部位 +${slotLevel(g)}，本件上限 +${UPGRADE.caps[g.q]}`));
  if (play || upgrading) weaponLine(g, lines);
  if (hint) lines.push(line('flavour', hint));
  const base = GEAR[g.base];
  const sub = t`${g.set ? t`套装` : QUALITY[g.q].grade}${base.name} · ${SLOT_NAME[base.slot]} · 物品等级 ${g.lv}`;
  const tip: ItemTip = { title: gearTitle(g), look: gearLook(g), icon: carriedIcon(g), sub, lines, vs: null };
  if (!play) return tip;
  tip.power = gearPower(g);
  const worn = G.hero.items[gearSlot(g)];
  if (worn === g) return tip;
  const vs = typeof worn === 'object' ? worn : null;
  const name = vs ? t`身上的${SLOT_NAME[base.slot]}：${gearName(vs)}` : t`空的${SLOT_NAME[base.slot]}栏`;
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
    sub: isConsumable(it) ? t`消耗品` : t`商店物品`,
    lines,
    vs: null,
  };
}
