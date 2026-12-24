// The five calamities in the horde's table: what each form and each servant is called, the ranks their rows carry and
// the body the army strikes. Their moves: calamity-natures.ts. As low in the import graph as sky-wild.ts.
import { t } from '../i18n/t.ts';
import type { CalamityId, ServantId } from './calamity.ts';
import { ECLIPSE } from './calamity-eclipse.ts';
import { EMPEROR } from './calamity-emperor.ts';
import { ENGINE } from './calamity-engine.ts';
import { MATRIARCH } from './calamity-matriarch.ts';
import { NATURES } from './calamity-natures.ts';
import { SERVITORS } from './calamity-retinue.ts';
import { COFFIN, WIDOW } from './calamity-widow.ts';
import type { CourtStats } from './court-wild.ts';

/** Everything of theirs that can be struck: seven forms, three servants and the widow's coffins. */
export type FiendId = CalamityId | ServantId | 'coffin';
/** Metres the forms were modelled at, to the top of the head or the wings. */
const TALL: Readonly<Record<CalamityId, number>> = {
  M33: 16.7,
  K24: 14.7,
  N01: 16.1,
  N02: 21.1,
  V12: 15.1,
  V13: 21.1,
  R01: 15.1,
};
/** Name, metres of the plain blow's reach in the calamity's own measure, seconds from one to the next. */
const BLOWS: Readonly<Record<CalamityId, readonly [name: string, reach: number, rate: number]>> = {
  M33: [t`裂冕渊母`, 11.4, 1.8],
  K24: [t`垂骨帝君`, 11, 1.9],
  N01: [t`堕落神皇`, 15.5, 1.8],
  N02: [t`蚀星之神`, 25, 2.2],
  V12: [t`白夜遗后`, 17, 2.1],
  V13: [t`血翼真祖`, 26, 2],
  R01: [t`失控神躯`, 11, 2.2],
};
const HIDE = { armor: 5, armorType: 'heavy', atkType: 'siege' } as const;
const tenth = (n: number): number => Math.round(n * 10) / 10;
/** The damage of one plain blow of each. */
const DMG: Readonly<Record<CalamityId, number>> = {
  M33: MATRIARCH.dmg,
  K24: EMPEROR.dmg,
  N01: ECLIPSE.dmg,
  N02: ECLIPSE.dmg,
  V12: WIDOW.dmg,
  V13: WIDOW.dmg,
  R01: ENGINE.dmg,
};
function formRow(id: CalamityId): CourtStats {
  const { hp, speed, trunk, scale } = NATURES[id];
  const [name, reach, rate] = BLOWS[id];
  return {
    name,
    hp,
    dmg: DMG[id],
    range: tenth(reach * scale),
    rate,
    spd: tenth(speed * scale),
    sc: tenth(TALL[id] * scale),
    body: Math.round(trunk.body * scale * 100) / 100,
    ...HIDE,
  };
}
function servantRow(id: ServantId, name: string): CourtStats {
  const { hp, speed, reach, share, wait } = SERVITORS[id];
  const { scale } = NATURES.V12;
  return {
    name,
    hp,
    dmg: Math.round(WIDOW.dmg * share),
    range: tenth(reach * scale),
    rate: wait,
    spd: tenth(speed * scale),
    sc: 2.4,
    body: 0.45,
    ...HIDE,
  };
}
export const FIEND_STATS: Readonly<Record<FiendId, CourtStats>> = {
  M33: formRow('M33'),
  K24: formRow('K24'),
  N01: formRow('N01'),
  N02: formRow('N02'),
  V12: formRow('V12'),
  V13: formRow('V13'),
  R01: formRow('R01'),
  R21: servantRow('R21', t`血剑近卫`),
  R22: servantRow('R22', t`血术士`),
  R25: servantRow('R25', t`血镰行刑官`),
  coffin: { name: t`猩红石棺`, hp: COFFIN.hp, dmg: 0, range: 0, rate: 0, spd: 0, sc: 3, body: 0.5, ...HIDE },
};
export const FIEND_RANK = {
  M33: 36,
  K24: 37,
  N01: 38,
  N02: 39,
  V12: 40,
  V13: 41,
  R01: 42,
  R21: 43,
  R22: 44,
  R25: 45,
  coffin: 46,
} as const satisfies Record<FiendId, number>;
/** The same ranks by the names zombies.ts gives them. */
export const FIEND_ZRANK = {
  abyssMother: FIEND_RANK.M33,
  boneEmperor: FIEND_RANK.K24,
  fallenEmperor: FIEND_RANK.N01,
  eclipsedGod: FIEND_RANK.N02,
  paleWidow: FIEND_RANK.V12,
  bloodAncestor: FIEND_RANK.V13,
  runawayGod: FIEND_RANK.R01,
  bloodGuard: FIEND_RANK.R21,
  bloodWarlock: FIEND_RANK.R22,
  bloodHeadsman: FIEND_RANK.R25,
  bloodCoffin: FIEND_RANK.coffin,
} as const;
/** The game's name for each of them, and that of its portrait. */
export const FIEND_KEY = {
  M33: 'abyss-mother',
  K24: 'bone-emperor',
  N01: 'fallen-emperor',
  N02: 'eclipsed-god',
  V12: 'pale-widow',
  V13: 'blood-ancestor',
  R01: 'runaway-god',
  R21: 'blood-guard',
  R22: 'blood-warlock',
  R25: 'blood-headsman',
  coffin: 'blood-coffin',
} as const satisfies Record<FiendId, string>;
export const isFiend = (id: string | undefined): id is FiendId => !!id && Object.hasOwn(FIEND_STATS, id);
export const isCalamity = (id: string | undefined): id is CalamityId => !!id && Object.hasOwn(NATURES, id);
/** The fiends' ranks are the highest of all. */
export const FIEND_LOWEST = Math.min(...Object.values(FIEND_RANK));
