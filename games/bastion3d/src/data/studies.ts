// City projects and one-off doctrines use the same research clock as army specialties.

import { t } from '../i18n/t.ts';
import { BLD_RULES } from './building-rules.ts';
import type { BuildingKey } from './buildings.ts';
import { NIGHT } from './night.ts';
import type { TechKey } from './research.ts';
export const PROJECTS = {
  cc: [
    [300, 200, 10],
    [600, 400, 10],
  ],
  house: [[240, 160, 25]],
  saw: [
    [100, 50, 10],
    [360, 180, 30],
  ],
  dock: [
    [220, 140, 20],
    [400, 200, 30],
  ],
  tower: [
    [210, 120, 20],
    [420, 210, 30],
  ],
  ballista: [[320, 160, 25]],
  catapult: [[360, 240, 30]],
} as const;
export type Project = keyof typeof PROJECTS;
export const isProject = (key: string): key is Project => Object.hasOwn(PROJECTS, key);
export const BUILD_PLANS = {
  balanced: ['saw', 'house', 'tower', 'dock', 'ballista', 'catapult'],
  army: ['house', 'saw', 'catapult', 'tower', 'ballista', 'dock'],
  turtle: ['tower', 'ballista', 'catapult', 'saw', 'house', 'dock'],
} as const;
/** What the doctrines change, for the rules and their own words alike. */
export const DOCTRINE_FX = {
  /** shield men: share taken of a shot, and how far they taunt */
  shield: { shot: 0.6, taunt: 8 },
  /** armour a sniper's shot ignores */
  pierce: { armor: 5 },
  barb: { pace: 0.85, time: 1.5 },
  /** seconds burnt rot stays barren */
  alchemy: { barren: 25 },
  /** share left of a shot's noise */
  quiet: { noise: 0.6 },
  beacon: { sight: 0.9 },
  merlon: { posts: 1 },
} as const;
const FX = DOCTRINE_FX;
const pct = (share: number): number => Math.round(share * 100);
function doctrine(name: string, building: BuildingKey, gold: number, wood: number, effect: string, keep = false) {
  return { name, building, gold, wood, effect, keep };
}
export const DOCTRINES = {
  shield: doctrine(
    t`塔盾`,
    'barracks',
    120,
    80,
    t`盾卫受到的远程伤害降低 ${pct(1 - FX.shield.shot)}%，嘲讽扩大至 ${FX.shield.taunt} 米`,
  ),
  pierce: doctrine(t`破甲弹`, 'barracks', 150, 60, t`狙击手无视 ${FX.pierce.armor} 点护甲和闪避`),
  barb: doctrine(
    t`倒刺箭`,
    'barracks',
    100,
    60,
    t`游侠命中后减速 ${pct(1 - FX.barb.pace)}%，持续 ${FX.barb.time} 秒，与寒霜取强`,
  ),
  alchemy: doctrine(
    t`炼金控火`,
    'barracks',
    120,
    100,
    t`纵火兵和迫击炮不点燃己方建筑和树，烧过的腐土停长 ${FX.alchemy.barren} 秒`,
  ),
  quiet: doctrine(t`消音弦`, 'barracks', 80, 60, t`我方射击惊醒尸群的半径缩小 ${pct(1 - FX.quiet.noise)}%`),
  beacon: doctrine(
    t`哨火`,
    'cc',
    100,
    80,
    t`士兵和防御塔的夜间视野从 ${pct(NIGHT.sight)}% 提升至 ${pct(FX.beacon.sight)}%`,
  ),
  militia: doctrine(t`战时民兵`, 'cc', 100, 100, t`民居被攻破最多涌出 ${BLD_RULES.manorZombies} 只行尸`),
  merlon: doctrine(t`垛口扩建`, 'cc', 150, 120, t`箭塔和瞭望塔各增加 ${FX.merlon.posts} 个驻军位`, true),
  oil: doctrine(t`圣油焚尸`, 'cc', 160, 120, t`塔和火焰击杀不留尸堆，阻断复生，也失去尸堆减速`, true),
};
export type Doctrine = keyof typeof DOCTRINES;
export const isDoctrine = (key: string): key is Doctrine => Object.hasOwn(DOCTRINES, key);
export const DOCTRINE_TIME = 30;
export type ResearchKey = Project | Doctrine | TechKey;
export const DOCTRINE_PLAN = {
  turtle: ['shield', 'merlon', 'beacon'],
  army: ['pierce', 'alchemy', 'shield'],
  balanced: ['shield', 'beacon', 'militia'],
} as const;
