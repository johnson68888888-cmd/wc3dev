// Legendary effect descriptions shared by tooltips and the forge.
import { LEGEND, type LegendKey } from '../data/legend.ts';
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
  rift: t`震地留下 3 秒裂地，范围内减速 40%`,
  resolve: t`不屈结束时自动施放一次震地，最低 1 级`,
  cyclone: t`剑刃风暴期间每次击杀延长 0.2 秒，最多延长 2 秒`,
  mirror: t`疾风步破隐后剑影在原地追加 60% 伤害的斩击`,
  marrow: t`食尸鬼爆裂变为小型霜冻新星，冻结 0.6 秒`,
  drake: t`冰霜巨龙吐息留下 4 秒冰面，范围内减速 50%`,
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
