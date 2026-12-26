// Warcraft III-style loading screen metadata: atmospheric map titles, lore subtitles and tactical tips.
import { CALAMITY_STORY } from '../data/calamity-lore.ts';
import type { MapSpec } from '../data/map.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { t } from '../i18n/t.ts';
import type { IconName } from './icons/icon.tsx';

export interface LoadingTip {
  icon: IconName;
  title: string;
  body: string;
}

const SNOW_RELIEF_TITLE: Partial<Record<MapSpec['relief'], string>> = {
  citadel: t`霜脊孤城`,
  ridge: t`凛冬长峡`,
  highland: t`冰冠断崖`,
};

const SNOW_WATER_TITLE: Partial<Record<MapSpec['water'], string>> = {
  sea: t`霜岸孤堡`,
  lakes: t`冻湖哨所`,
};

function temperateTitle(m: MapSpec): string {
  if (m.relief === 'citadel') return t`高台孤城`;
  if (m.relief === 'ridge') return m.water === 'sea' ? t`绝壁海峡` : t`铁血峡谷`;
  if (m.relief === 'highland') return m.water === 'sea' ? t`绝壁海砦` : t`断崖要塞`;
  if (m.water === 'sea') return t`海角孤城`;
  if (m.water === 'lakes') return t`镜湖防线`;
  return m.trees === 'lush' || m.trees === 'dense' ? t`幽林孤城` : t`荒原孤垒`;
}

/** Atmospheric Warcraft III-style battleground title derived from a curated preset or the terrain and biome. */
export function loadingMapTitle(m: MapSpec): string {
  const preset = findMapPreset(m);
  if (preset) return preset.name;
  if (m.biome === 'snow') return SNOW_RELIEF_TITLE[m.relief] ?? SNOW_WATER_TITLE[m.water] ?? t`凛冬霜原`;
  return temperateTitle(m);
}

/** Curated Warcraft III-style tactical hints rotated across loading screens. */
const LOADING_TIPS: readonly LoadingTip[] = [
  {
    icon: 'firebearer',
    title: t`火炬手 · 范围清群`,
    body: t`火炬手投掷的燃烧陶罐能点燃成片尸群并造成恐慌乱窜，但切忌在木屋与密林紧贴处引燃大火。`,
  },
  {
    icon: 'foe:bloat',
    title: t`警惕 · 剧毒爆囊尸`,
    body: t`散发酸绿荧光的爆囊尸在临死时会炸裂酸液重创近战防线，优先用狙击手和弩炮在墙外点杀。`,
  },
  {
    icon: 'foe:ram',
    title: t`破城 · 撞城巨尸`,
    body: t`扛着铁箍冲城木的撞城尸对城墙伤害极高，利用铸铁守卫震地眩晕或集火阻截能保住防线缺口。`,
  },
  {
    icon: 'tower',
    title: t`驻防与高地优势`,
    body: t`箭塔、城门与指挥中心皆可进驻士兵安全输出；将远程部队部署在高地坡顶可获得额外射程与伤害。`,
  },
  {
    icon: 'altar',
    title: t`白昼清野 · 英雄成长`,
    body: t`每波夜幕退去后，派遣英雄与小队清剿野外营地，既能获取金币经验，也能爆出紫橙套装与传奇遗物。`,
  },
  {
    icon: 'guardsman',
    title: t`盾卫驻守 · 兵种协同`,
    body: t`重甲卫士手持盾剑抵挡前排撕咬，配合后排游侠、狙击手与火盆视野，可在黑夜尸潮中稳如磐石。`,
  },
  {
    icon: 'foe:king',
    title: t`终局之战 · 尸潮总攻`,
    body: t`地狱难度下，摧毁主巢会直接进入第 12 波。即使在第 1 波拆巢，双首领和全部剩余尸潮也会立刻进攻。`,
  },
  {
    icon: 'bone-emperor',
    title: t`传说 · 五大灾厄`,
    body: CALAMITY_STORY[0],
  },
  {
    icon: 'runaway-god',
    title: t`传说 · 封印之锁`,
    body: CALAMITY_STORY[1],
  },
  {
    icon: 'calamityCitadel',
    title: t`灾厄苏醒 · 抢先拆巢`,
    body: t`封印解开后五座巢穴同时升起。赶在培育完成前拆掉一座，那位灾厄就不会出世；活着的灾厄越多，每一位越强。`,
  },
];

/** Deterministically picks a tip index for a launch seed / counter so each match shows a fresh hint. */
export function pickLoadingTip(seed: number): LoadingTip {
  return LOADING_TIPS[Math.abs(seed) % LOADING_TIPS.length];
}
