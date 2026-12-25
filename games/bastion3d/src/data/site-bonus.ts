// What holding each landmark brings: told when it is taken, and by its tip.
import { t } from '../i18n/t.ts';
import type { FrontierSite } from './frontier.ts';

/** Empty where nothing lasting is won. */
export const SITE_BONUS: Record<FrontierSite, string> = {
  'iron-mine': t`每 30 秒获得 2 份精铁`,
  'gem-mine': t`每 60 秒获得 1 枚宝石碎片`,
  'mercenary-hall': t`解锁雇佣兵营，可招募铁锤卫士、火枪手和迫击炮手`,
  'lost-fort': t`自动射击附近的敌人`,
  'resin-works': t`每 5 秒获得 7 木材`,
  'warden-lodge': t`解锁雇佣兵营，可招募林地枪卫、捕网猎手和护林祭司`,
  'forest-depot': t`每 5 秒获得 9 金币`,
  gate: t`占领两座后，右键点门传送部队`,
  'court-palace': '',
  'court-temple': t`解锁雇佣兵营，可招募缄潮祭司、鳐翼伏猎者、绯幕幽母和黑礁王钳`,
  'court-spring': t`附近的部队每秒恢复 9 点生命`,
  'court-vault': '',
  'court-stele': t`英雄技能冷却缩短 10%`,
  'sky-palace': '',
  'sky-hive': t`解锁雇佣兵营，可招募苍钢近卫、裂空猎鹰、雷牙战狼、浮游修复者和裂地巨蝎`,
  'sky-shrine': t`照亮四周 42 米`,
  'sky-works': t`照亮四周 42 米`,
  'sky-vault': '',
  'arcane-palace': '',
  'arcane-college': t`解锁雇佣兵营，可招募火焰术士、雷霆术士、寒霜法师、奥术射手、魔铠守卫和秘法修女`,
  'arcane-altar': t`我方魔法伤害提高 10%`,
  'arcane-mine': t`每 5 秒获得 9 金币，每 50 秒获得 1 枚宝石碎片`,
  'arcane-library': '',
  'arcane-portal': t`右键点门庭，把门前的部队送回指挥中心`,
};
