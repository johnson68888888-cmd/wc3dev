// City projects and one-off doctrines use the same research clock as army specialties.

import { t } from '../i18n/t.ts';
import type { BuildingKey } from './buildings.ts';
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
function doctrine(name: string, building: BuildingKey, gold: number, wood: number, effect: string, keep = false) {
  return { name, building, gold, wood, effect, keep };
}
export const DOCTRINES = {
  shield: doctrine(t`塔盾`, 'barracks', 120, 80, t`盾卫受到的远程伤害降低 40%，嘲讽扩大至 8 米`),
  pierce: doctrine(t`破甲弹`, 'barracks', 150, 60, t`狙击手无视 5 点护甲和闪避`),
  barb: doctrine(t`倒刺箭`, 'barracks', 100, 60, t`游侠命中后减速 15%，持续 1.5 秒，与寒霜取强`),
  alchemy: doctrine(t`炼金控火`, 'barracks', 120, 100, t`纵火兵和迫击炮不点燃己方建筑和树，烧过的腐土停长 25 秒`),
  quiet: doctrine(t`消音弦`, 'barracks', 80, 60, t`我方射击惊醒尸群的半径缩小 40%`),
  beacon: doctrine(t`哨火`, 'cc', 100, 80, t`士兵和防御塔的夜间视野从 80% 提升至 90%`),
  militia: doctrine(t`战时民兵`, 'cc', 100, 100, t`民居被攻破最多涌出 2 只行尸`),
  merlon: doctrine(t`垛口扩建`, 'cc', 150, 120, t`箭塔和瞭望塔各增加 1 个驻军位`, true),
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
