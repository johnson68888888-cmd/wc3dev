// Gear texts built from the data tables: affixes, legendary effects, the item tooltip.
import { AFFIX, type AffixKey } from '../data/affixes.ts';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { type Gear, gearName, gearSell } from '../gear.ts';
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

/** A dropped item's name, affixes (the main one first), legendary effect and sale price. */
export function gearTip(g: Gear): string {
  const aff = g.aff.map((a) => affixText(a.k, a.v)).join('，');
  const leg = g.leg ? `。传奇：${legendText(g.leg)}` : '';
  return `${gearName(g)}：${aff}${leg}（携带即生效，出售 ${gearSell(g)} 金）`;
}
