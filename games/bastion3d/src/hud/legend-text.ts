// What legendary effects and sets do, in words; shared by tooltips and the forge.
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { SETS, type SetKey } from '../data/sets.ts';
import { SKILL } from '../data/skills.ts';
import { t } from '../i18n/t.ts';
import { pctOf } from './format.ts';

const L = LEGEND;
/** What each legendary effect does, in words. */
const LEGEND_TEXT: Record<LegendKey, string> = {
  solar: L.solar.desc,
  raven: L.raven.desc,
  lion: L.lion.desc,
  wing: L.wing.desc,
  rampart: L.rampart.desc,
  dusk: L.dusk.desc,
  legate: L.legate.desc,
  laurel: L.laurel.desc,
  dread: L.dread.desc,
  rift: t`震地留下 ${L.rift.dur} 秒裂地，范围内减速 ${pctOf(L.rift.slow)}`,
  resolve: t`不屈结束时自动施放一次震地，最低 ${L.resolve.minLv} 级`,
  cyclone: t`剑刃风暴期间每次击杀延长 ${L.cyclone.step} 秒，最多延长 ${L.cyclone.max} 秒`,
  mirror: t`疾风步破隐后剑影在原地追加 ${pctOf(L.mirror.pct)} 伤害的斩击`,
  marrow: t`食尸鬼爆裂变为小型霜冻新星，冻结 ${L.marrow.dur} 秒`,
  drake: t`冰霜巨龙吐息留下 ${L.drake.dur} 秒冰面，范围内减速 ${pctOf(L.drake.slow)}`,
  quake: t`普攻对目标周围 ${SKILL.cleave.r} 米内其他僵尸额外造成 ${L.quake.dmg} 伤害`,
  bastion: t`施放盾墙时恢复 ${L.bastion.heal} 生命`,
  tempest: t`普攻暴击时闪电跳向 ${L.tempest.r} 米内的 ${L.tempest.jumps} 个僵尸，每跳 ${L.tempest.dmg} 伤害`,
  gale: t`烈刃突袭落地时对 ${L.gale.r} 米内僵尸造成 ${L.gale.dmg} 伤害`,
  rime: t`普攻减速目标及周围 ${SKILL.cleave.r} 米内僵尸 ${L.rime.slow} 秒，对周围僵尸额外造成 ${L.rime.dmg} 伤害`,
  glacier: t`霜冻新星中心 ${L.glacier.r} 米内额外造成 ${L.glacier.dmg} 伤害`,
  thunder:
    t`英雄的攻击命中时 ${pctOf(L.thunder.chance)} 几率放出连锁闪电，` +
    t`依次跳向 ${L.thunder.r} 米内最近的 ${L.thunder.jumps} 个僵尸，每跳 ${L.thunder.dmg} 伤害`,
  split: t`穿刺箭向两侧 ${L.split.angle} 度各多射一支，造成 ${pctOf(L.split.dmg)} 伤害`,
  ember: t`火雨结束后原地留下 ${L.ember.dur} 秒火焰地面，每秒 ${L.ember.dps} 伤害`,
  corpse: t`英雄击杀的僵尸 ${pctOf(L.corpse.chance)} 几率爆炸，对 ${L.corpse.r} 米内的僵尸造成 ${L.corpse.dmg} 伤害`,
  dawnplate: t`破晓冷却减少 ${L.dawnplate.cd} 秒，施放后 ${L.dawnplate.ward} 秒内英雄受到的伤害减少 ${pctOf(1 - L.dawnplate.take)}`,
  cloak: t`英雄附近或光环内的士兵每次攻击恢复 ${L.cloak.heal} 生命`,
};
export const legendText = (k: LegendKey): string => LEGEND_TEXT[k];

const S = SETS;
/** What each set gives at two and three distinct pieces, in words. */
const SET_TEXT: Record<SetKey, readonly [string, string]> = {
  wind: [
    t`英雄攻速 +${pctOf(S.wind.haste)}`,
    t`疾风步破隐或剑刃风暴首击，向目标 ${S.wind.r} 米内另一敌人追加一次 ${pctOf(S.wind.hit)} 普攻伤害的风刃`,
  ],
  winter: [
    t`召唤物受伤减少 ${pctOf(1 - S.winter.take)}`,
    t`召唤物命中后 ${S.winter.dur} 秒内，该敌人受到骑士及其召唤物的伤害 +${pctOf(S.winter.mul - 1)}，刷新不叠加`,
  ],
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
