// The sky forge on a map: what its ten fighters are called, the ranks its wild guards carry in the horde's table, and
// who keeps which landmark. Their numbers: sky-units.ts. As low in the import graph as court-wild.ts.
import { t } from '../i18n/t.ts';
import type { CourtStats, HallPost } from './court-wild.ts';
import { UNIT, type UnitId, unitClip } from './sky-units.ts';

const NAME: Readonly<Record<UnitId, string>> = {
  U01: t`苍钢近卫`,
  U02: t`裂空猎鹰`,
  U03: t`雷牙战狼`,
  U04: t`浮游修复者`,
  U05: t`裂地巨蝎`,
  U06: t`苍翼裁决者`,
  U07: t`山岳泰坦`,
  U08: t`星陨亚龙`,
  J2: t`苍翼龙皇`,
  J3: t`苍翼龙皇·天穹裁决`,
};
const IDS = Object.keys(UNIT) as UnitId[];
/** Its row as panels, the crowd and the army read it; `range` from middle to hide, `rate` one blow and the rest. */
function statsOfMachine(id: UnitId): CourtStats {
  const { hp, dmg, atk, armor, hide, speed, tall, body, reach, rest } = UNIT[id];
  const rate = Math.round((unitClip(id, 'Attack').seconds + rest) * 100) / 100;
  return {
    name: NAME[id],
    hp,
    dmg,
    atkType: atk,
    range: Math.round((body + reach) * 100) / 100,
    rate,
    spd: speed,
    sc: tall,
    body,
    armor,
    armorType: hide,
  };
}
export const SKY_STATS = Object.fromEntries(IDS.map((id) => [id, statsOfMachine(id)])) as Readonly<
  Record<UnitId, CourtStats>
>;
export const SKY_RANK = {
  U01: 26,
  U02: 27,
  U03: 28,
  U04: 29,
  U05: 30,
  U06: 31,
  U07: 32,
  U08: 33,
  J2: 34,
  J3: 35,
} as const satisfies Record<UnitId, number>;
/** The same ranks by the names zombies.ts gives them. */
export const SKY_ZRANK = {
  steelGuard: SKY_RANK.U01,
  skyFalcon: SKY_RANK.U02,
  stormWolf: SKY_RANK.U03,
  mender: SKY_RANK.U04,
  riftScorpion: SKY_RANK.U05,
  arbiter: SKY_RANK.U06,
  titan: SKY_RANK.U07,
  starDrake: SKY_RANK.U08,
  emperor: SKY_RANK.J2,
  ascended: SKY_RANK.J3,
} as const;
/** The army's name for each of them. */
export const SKY_KEY = {
  U01: 'steel-guard',
  U02: 'sky-falcon',
  U03: 'storm-wolf',
  U04: 'sky-mender',
  U05: 'rift-scorpion',
  U06: 'sky-arbiter',
  U07: 'mountain-titan',
  U08: 'star-drake',
  J2: 'sky-emperor',
  J3: 'sky-ascended',
} as const satisfies Record<UnitId, string>;
export type SkyKey = (typeof SKY_KEY)[UnitId];
/** Camp id, portrait and icon of the emperor. */
export const SKY_EMPEROR = SKY_KEY.J2;
/** Clear ground he needs round him, m. */
export const EMPEROR_ARENA = 12;

export type SkySite = 'sky-palace' | 'sky-hive' | 'sky-shrine' | 'sky-works' | 'sky-vault';
export const SKY_POSTS = {
  'sky-palace': {
    name: t`龙皇神庭`,
    model: 'B03',
    s: 1,
    top: 22.6,
    clear: 20,
    back: 5,
    crew: ['J2'],
    out: 17,
    tier: 2,
  },
  'sky-hive': {
    name: t`三联机兵巢`,
    model: 'B04C',
    s: 1,
    top: 12,
    clear: 13,
    crew: ['U01', 'U03', 'U03'],
    out: 9,
    tier: 1,
  },
  'sky-shrine': {
    name: t`苍穹能源圣殿`,
    model: 'B02',
    s: 1,
    top: 17.4,
    clear: 12,
    crew: ['U06', 'U02', 'U02'],
    out: 9,
    tier: 2,
  },
  'sky-works': {
    name: t`龙脊机械工坊`,
    model: 'B01B',
    s: 1,
    top: 9.5,
    clear: 16,
    crew: ['U05', 'U04'],
    out: 12,
    tier: 1,
  },
  'sky-vault': {
    name: t`星核宝库`,
    model: 'B05',
    s: 1,
    top: 11.6,
    clear: 14,
    crew: ['U07', 'U08'],
    out: 10.5,
    tier: 2,
    hoard: { gold: 500, loot: 'chief' },
  },
} as const satisfies Record<SkySite, HallPost>;
