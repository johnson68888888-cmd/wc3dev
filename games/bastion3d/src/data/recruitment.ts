// The three special training buildings. The catalogues also fix the keyboard slots of locked units.
import { t } from '../i18n/t.ts';
import type { BuildingDef } from './def-shape.ts';
import { HIRES } from './frontier.ts';
import { HERO_KINDS, HEROES } from './hero.ts';
import { LORD_UNITS } from './lords.ts';

export const RECRUITMENT = {
  mercenaryCamp: {
    name: t`雇佣兵营`,
    flammable: 0.8,
    sight: 14,
    w: 5,
    hp: 1100,
    gold: 250,
    wood: 100,
    bt: 18,
    terr: 12,
    h: 3.4,
    trains: HIRES,
    note: t`首次占领矮人雇佣兵营、守林人营地、潮汐神殿或三联机兵巢后解锁。只可招募当前占领营地的佣兵，失守不影响已排队的订单。`,
  },
  lordAltar: {
    name: t`首领祭坛`,
    flammable: 0.1,
    sight: 18,
    w: 7,
    depth: 6,
    hp: 2000,
    gold: 500,
    wood: 200,
    bt: 30,
    terr: 14,
    h: 5.22,
    light: true,
    trains: LORD_UNITS,
    note: t`击败任一世界首领后解锁，限建一座。可召唤已击败的首领及其卫士，每种限一名，阵亡可重招。`,
  },
  altar: {
    name: t`英雄祭坛`,
    flammable: 0.3,
    sight: 12,
    w: 3,
    hp: 700,
    gold: 100,
    wood: 40,
    bt: 6,
    terr: 11,
    h: 2.85,
    trains: HERO_KINDS.map((k) => HEROES[k].unit),
    light: true,
    note: t`召唤唯一的英雄，阵亡后可在此复活（保留等级和物品）。`,
  },
} as const satisfies Record<string, Omit<BuildingDef, 'key'>>;
