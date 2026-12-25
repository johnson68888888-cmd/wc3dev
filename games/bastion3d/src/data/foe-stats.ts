// The one table of what every fighter of the horde and of the wild is worth. A row holds real values, never a share of
// another row. Difficulty, night, wave growth and a camp's tier come on top in one place: zombies/zombie-power.ts.
// The guards and lords of the neutral halls keep rows with the same fields (data/hall-posts.ts GUARD_STATS);
// data/foes.ts puts all of them behind one lookup.
import { t } from '../i18n/t.ts';
import type { ArmorType, AtkType } from './damage.ts';

/** Classes of weight, lightest first (data/heft.ts). The hot loops pass the class, an integer. */
export const HEFT = { light: 0, melee: 1, hero: 2, heavy: 3, iron: 4, giant: 5 } as const;
type FoeTier = 'common' | 'special' | 'troop' | 'elite' | 'boss' | 'wild';

export interface FoeStats {
  name: string;
  tier: FoeTier;
  hp: number;
  /** One basic blow on a soldier, and on a building. */
  dmg: number;
  bdmg: number;
  /** m from its own middle to the victim's; 0: at arm's length (its body and ZOMBIE.reachSoldier). */
  range: number;
  /** Seconds from one basic blow to the next. */
  rate: number;
  /** m/s */
  spd: number;
  armor: number;
  armorType: ArmorType;
  atkType: AtkType;
  /** Radius (m) of the room it takes in a fight. */
  body: number;
  heft: number;
}
type Numbers = readonly [
  hp: number,
  dmg: number,
  bdmg: number,
  range: number,
  rate: number,
  spd: number,
  armor: number,
  body: number,
];
const row = (
  name: string,
  tier: FoeTier,
  [hp, dmg, bdmg, range, rate, spd, armor, body]: Numbers,
  armorType: ArmorType,
  atkType: AtkType,
  heft: number,
): FoeStats => ({ name, tier, hp, dmg, bdmg, range, rate, spd, armor, armorType, atkType, body, heft });

const { light, heavy, giant } = HEFT;
//                                 hp, dmg, bdmg, range, rate, spd, armor, body
/** The four bodies of the crowd, by the names of ZTYPE. */
export const CROWD_STATS = {
  walker: row(t`行尸`, 'common', [40, 8, 8, 0, 1.3, 1.7, 0, 0.34], 'heavy', 'normal', light),
  runner: row(t`疾尸`, 'common', [25, 5, 5, 0, 0.8, 4.6, 0, 0.32], 'light', 'normal', light),
  fat: row(t`胖尸`, 'common', [320, 45, 45, 0, 2, 1.2, 3, 0.78], 'heavy', 'siege', heavy),
  boss: row(t`尸王`, 'boss', [8000, 150, 240, 0, 2.4, 1.6, 4, 1.6], 'heavy', 'chaos', giant),
} as const;
/**
 * Those the crowd sends out with a craft of their own, by the names of ZRANK. In 地狱 the father has more: HELL_FATHER.
 */
export const SPECIAL_STATS = {
  elite: row(t`精英疾尸`, 'special', [100, 8, 8, 0, 0.8, 4.6, 0, 0.32], 'light', 'normal', light),
  bloat: row(t`剧毒爆囊尸`, 'special', [40, 8, 8, 0, 1.3, 1.7, 0, 0.34], 'heavy', 'normal', light),
  ram: row(t`撞城巨尸`, 'special', [72, 8, 8, 0, 1.3, 1.275, 0, 0.34], 'heavy', 'normal', light),
  breaker: row(t`裂石爆尸`, 'special', [480, 45, 45, 0, 2, 0.9, 3, 0.78], 'heavy', 'siege', heavy),
  spitter: row(t`腐液喷吐者`, 'special', [90, 14, 0, 10, 2, 1.6, 0, 0.34], 'light', 'magic', light),
  witch: row(t`唤尸骨巫`, 'special', [150, 0, 0, 6, 8, 1.5, 0, 0.34], 'light', 'normal', light),
  father: row(t`哀恸天父`, 'boss', [2560, 45, 45, 10, 2, 1.608, 3, 1.1], 'heavy', 'siege', heavy),
} as const;
/** The legion, by its actors' ids. The moves (data/legion-tracks.json, host-skills.ts, host-elders.ts) say how each
 *  blow lands; a skill has its own amount, the basic blow takes `dmg`. */
export const LEGION_STATS = {
  F02: row(t`断日傀皇`, 'boss', [3270, 78, 35.1, 6.49, 2.15, 1.83, 3, 1.2], 'heavy', 'siege', giant),
  F04: row(t`血茧圣母`, 'boss', [3270, 70, 31.5, 10.5, 1.94, 1.66, 3, 1.3], 'heavy', 'siege', giant),
  F06: row(t`三首噬魂龙`, 'boss', [3270, 92, 41.4, 5.92, 1.65, 1.53, 3, 1.4], 'heavy', 'siege', giant),
  F08: row(t`断枷狱主`, 'boss', [3270, 93, 41.85, 5.51, 1.98, 1.86, 3, 1.3], 'heavy', 'siege', giant),
  U01: row(t`负城巨尸`, 'troop', [795, 57, 25.65, 3.14, 1.82, 1.64, 3, 0.8], 'heavy', 'siege', heavy),
  U02: row(t`腐囊炮兽`, 'troop', [795, 57, 25.65, 7.9, 2.12, 1.55, 0, 0.78], 'heavy', 'normal', heavy),
  U03: row(t`骨面夜枭`, 'troop', [795, 57, 25.65, 2.61, 1.49, 2.65, 0, 0.5], 'heavy', 'normal', heavy),
  U04: row(t`裂地潜虫`, 'troop', [795, 57, 25.65, 2.02, 1.42, 1.6, 0, 0.7], 'heavy', 'normal', heavy),
  U05: row(t`绯纱殓母`, 'troop', [795, 57, 25.65, 6.4, 1.66, 2.25, 0, 0.4], 'heavy', 'normal', heavy),
  U06: row(t`引魂魇`, 'troop', [795, 57, 25.65, 6.1, 1.84, 2.25, 0, 0.45], 'heavy', 'normal', heavy),
  S02: row(t`错臂缝尸`, 'troop', [795, 57, 25.65, 2.16, 1.25, 2.21, 0, 0.5], 'heavy', 'normal', heavy),
  S04: row(t`拼骨尸犬`, 'troop', [795, 57, 25.65, 1.95, 1, 3.67, 0, 0.45], 'heavy', 'normal', heavy),
  S06: row(t`双生缝尸`, 'troop', [795, 57, 25.65, 2.25, 1.31, 1.98, 0, 0.5], 'heavy', 'normal', heavy),
  E02: row(t`铆骨刑卫`, 'elite', [1110, 83, 37.35, 4.47, 1.73, 1.98, 3, 0.8], 'heavy', 'siege', heavy),
  E04: row(t`双首猎爵`, 'elite', [1110, 83, 37.35, 3.21, 1.31, 2.65, 3, 0.7], 'heavy', 'siege', heavy),
  E06: row(t`裂音女妖`, 'elite', [1110, 83, 37.35, 7.3, 1.77, 2.25, 3, 0.6], 'heavy', 'siege', heavy),
  // no share of the difficulty in the hp of these two: they come with the waves and the camps, not from the colony
  C01: row(t`腐化巨尸`, 'elite', [3840, 62, 27.9, 3, 1.75, 1.75, 3, 0.8], 'heavy', 'siege', heavy),
  C02: row(t`营地首领`, 'elite', [3840, 34, 15.3, 2.9, 1.55, 2.2, 3, 0.7], 'heavy', 'siege', heavy),
} as const;
export type LegionId = keyof typeof LEGION_STATS;
/** The brood mother at the head of a camp, by the camp's tier: the youngest has no plate yet. */
export const BROOD_STATS: readonly FoeStats[] = [
  { ...LEGION_STATS.C02, hp: 480, armor: 0, atkType: 'normal' },
  { ...LEGION_STATS.C02, hp: 2000 },
  LEGION_STATS.C02,
];
/** The beasts and wardens of the field; how many there are and how tall: data/frontier.ts WILDLIFE. */
export const WILD_STATS = {
  wolf: row(t`野狼`, 'wild', [185, 5, 5, 1.6, 0.8, 4.6, 0, 0.32], 'light', 'normal', light),
  bear: row(t`巨熊`, 'wild', [1050, 45, 45, 1.85, 2, 1.2, 3, 0.78], 'heavy', 'siege', heavy),
  ogre: row(t`食人魔`, 'wild', [1300, 45, 45, 2.42, 2, 1.2, 3, 0.78], 'heavy', 'siege', heavy),
  'stone-warden': row(t`岩石怪`, 'wild', [2200, 45, 45, 2.65, 2, 1.2, 3, 0.78], 'heavy', 'siege', heavy),
  'tomb-oak': row(t`古树卫士`, 'wild', [2400, 45, 45, 2.55, 2, 1.2, 3, 0.78], 'heavy', 'siege', heavy),
  'tusk-boar': row(t`獠牙野猪`, 'wild', [520, 45, 45, 2.15, 2, 1.2, 3, 0.78], 'heavy', 'siege', heavy),
  'web-spider': row(t`织网巨蛛`, 'wild', [245, 5, 5, 1.6, 0.8, 4.6, 0, 0.32], 'light', 'normal', light),
  'iron-stag-beetle': row(t`铁甲锹甲`, 'wild', [950, 45, 45, 2.4, 2, 1.2, 3, 0.78], 'heavy', 'siege', heavy),
} as const;
