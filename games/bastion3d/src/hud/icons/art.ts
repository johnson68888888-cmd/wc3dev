// Painterly WebP sprite-atlas map for portraits (allies, monsters, buildings), items, stones, statuses, skills & stats.

import calamityHd from '../../assets/icons/2x/calamity.webp';
import courtHd from '../../assets/icons/2x/court.webp';
import forgeHd from '../../assets/icons/2x/forge.webp';
import frontierHd from '../../assets/icons/2x/frontier.webp';
import heirloomsHd from '../../assets/icons/2x/heirlooms.webp';
import hiringHd from '../../assets/icons/2x/hiring.webp';
import iconsCombatHd from '../../assets/icons/2x/icons-combat.webp';
import iconsLichHd from '../../assets/icons/2x/icons-lich.webp';
import iconsSkillsExtraHd from '../../assets/icons/2x/icons-skills-extra.webp';
import iconsStonesStatusHd from '../../assets/icons/2x/icons-stones-status.webp';
import itemsBasicHd from '../../assets/icons/2x/items-basic.webp';
import itemsRareHd from '../../assets/icons/2x/items-rare.webp';
import keepsHd from '../../assets/icons/2x/keeps.webp';
import masonryHd from '../../assets/icons/2x/masonry.webp';
import pactHd from '../../assets/icons/2x/pact.webp';
import portraitsBuildingsHd from '../../assets/icons/2x/portraits-buildings.webp';
import portraitsUnitsHd from '../../assets/icons/2x/portraits-units.webp';
import regaliaHd from '../../assets/icons/2x/regalia.webp';
import relicsHd from '../../assets/icons/2x/relics.webp';
import siegeHd from '../../assets/icons/2x/siege.webp';
import siege2Hd from '../../assets/icons/2x/siege2.webp';
import signaturesHd from '../../assets/icons/2x/signatures.webp';
import stagHd from '../../assets/icons/2x/stag.webp';
import studiesHd from '../../assets/icons/2x/studies.webp';
import swordmasterHd from '../../assets/icons/2x/swordmaster.webp';
import talentsHd from '../../assets/icons/2x/talents.webp';
import wardHd from '../../assets/icons/2x/ward.webp';
import woodlandHd from '../../assets/icons/2x/woodland.webp';
import calamity from '../../assets/icons/calamity.webp';
import court from '../../assets/icons/court.webp';
import forge from '../../assets/icons/forge.webp';
import frontier from '../../assets/icons/frontier.webp';
import heirlooms from '../../assets/icons/heirlooms.webp';
import hiring from '../../assets/icons/hiring.webp';
import iconsCombat from '../../assets/icons/icons-combat.webp';
import iconsLich from '../../assets/icons/icons-lich.webp';
import iconsSkillsExtra from '../../assets/icons/icons-skills-extra.webp';
import iconsStonesStatus from '../../assets/icons/icons-stones-status.webp';
import itemsBasic from '../../assets/icons/items-basic.webp';
import itemsRare from '../../assets/icons/items-rare.webp';
import keeps from '../../assets/icons/keeps.webp';
import masonry from '../../assets/icons/masonry.webp';
import pact from '../../assets/icons/pact.webp';
import portraitsBuildings from '../../assets/icons/portraits-buildings.webp';
import portraitsUnits from '../../assets/icons/portraits-units.webp';
import regalia from '../../assets/icons/regalia.webp';
import relics from '../../assets/icons/relics.webp';
import siege from '../../assets/icons/siege.webp';
import siege2 from '../../assets/icons/siege2.webp';
import signatures from '../../assets/icons/signatures.webp';
import stag from '../../assets/icons/stag.webp';
import studies from '../../assets/icons/studies.webp';
import swordmaster from '../../assets/icons/swordmaster.webp';
import talents from '../../assets/icons/talents.webp';
import ward from '../../assets/icons/ward.webp';
import woodland from '../../assets/icons/woodland.webp';
import warehouse from '../../assets/warehouse.webp';
import { NEST_KEYS } from '../../data/calamity-nests.ts';
import { COURT_PACT, COURT_TROOPS } from '../../data/court-hires.ts';
import { MAT_KEYS } from '../../data/forge.ts';
import { STILLS } from './stills.ts';
/** sheet: the atlas; hd: the same atlas at twice the pixels, drawn when the screen is dense (ui-zoom.ts hiDpi). */
export interface ArtTile {
  readonly viewBox: string;
  readonly sheet: string;
  readonly hd: string;
  readonly cols: number;
  readonly rows: number;
  readonly col: number;
  readonly row: number;
}
const grid = (
  [sheet, hd]: readonly [string, string],
  cols: number,
  rows: number,
  names: readonly string[],
): Record<string, ArtTile> => {
  const out: Record<string, ArtTile> = {};
  // The first skill sheet has a black gutter of 1/16 on each edge inside every cell.
  const viewBox = sheet === iconsSkillsExtra ? '1.7 1.7 22.6 22.6' : '0 0 26 26';
  for (let i = 0; i < names.length; i++) {
    if (!names[i]) continue;
    out[names[i]] = { sheet, hd, viewBox, cols, rows, col: i % cols, row: Math.floor(i / cols) };
  }
  return out;
};
const UNITS = grid([portraitsUnits, portraitsUnitsHd], 5, 5, [
  ...'hero iron blademaster lichking ranger'.split(' '),
  ...'sniper guardsman firebearer ghoul foe:walker'.split(' '),
  ...'foe:coat foe:runner foe:fat foe:bloat foe:ram'.split(' '),
  ...'foe:elite foe:champion foe:leader foe:father foe:king'.split(' '),
  'priest',
  'foe:spitter',
  'foe:breaker',
]);
const BUILDINGS = grid([portraitsBuildings, portraitsBuildingsHd], 7, 3, [
  ...'cc house saw wall swall tower ballista'.split(' '),
  ...['catapult', '', 'well', '', 'barracks', 'altar', 'shop'],
  ...'brazier dock hive nest spike pool crest'.split(' '),
]);
const ITEMS_BASIC = grid([itemsBasic, itemsBasicHd], 4, 4, [
  ...['sword', 'armor', '', '', '', '', '', 'potion'], // the empty tiles held shop gear no longer sold
  ...'gear:bow gear:crossbow gear:mail gear:shield gear:helm gear:amulet gear:ring gear:boots'.split(' '),
]);
const ITEMS_RARE = grid([itemsRare, itemsRareHd], 4, 4, [
  'leg:thunder',
  'leg:split',
  'leg:ember',
  'leg:corpse',
  'leg:dawnplate',
  'leg:cloak',
  'art:watcher',
  'art:iron',
  ...'set:hunter:0 set:hunter:1 set:hunter:2'.split(' '),
  'special:blade',
  'set:wall:0',
  'set:wall:1',
  'set:wall:2',
]);
const COMBAT = grid([iconsCombat, iconsCombatHd], 4, 4, [
  'atk:normal',
  'atk:pierce',
  'atk:siege',
  'atk:magic',
  'atk:chaos',
  'arm:light',
  'arm:medium',
  'arm:heavy',
  'arm:fort',
  'arm:hero',
  '',
  '',
  'stat:range',
  'stat:rate',
  'stat:speed',
  'stat:crit',
]);
const STONES_STATUS = grid([iconsStonesStatus, iconsStonesStatusHd], 4, 4, [
  '',
  '',
  '',
  '',
  '', // retired soul stones share this atlas with status icons
  'status:stun',
  'status:slow',
  'status:burn',
  'status:shaken',
  'status:wounded',
  'status:cold',
  'status:tired',
  'gold',
  'wood',
  'pop',
  'kills',
]);
const SKILLS_EXTRA = grid([iconsSkillsExtra, iconsSkillsExtraHd], 4, 4, [
  'pierce',
  'flare',
  'aura',
  'instinct',
  'dawn',
  'stomp',
  'bulwark',
  'mend',
  'cleave',
  'unbowed',
  'stat:evade',
  'stat:mats',
  'stat:stone',
  'stat:sight',
  'stat:splash',
  'stat:garrison',
]);
const LICH = grid([iconsLich, iconsLichHd], 3, 3, [
  '', // portraits now come from the same GLBs as the selection panel
  '',
  'frostnova',
  'raiseghoul',
  'frostmourne',
  'deathaura',
  'frostwyrm',
  'status:freeze',
  'art:lichking',
]);
const ART: Readonly<Record<string, ArtTile>> = {
  ...grid(
    [studies, studiesHd],
    4,
    4,
    'orb shield alchemy quiet pierce barb beacon militia merlon oil armor0 armor1 weapon0 weapon1 fort0 fort1'
      .split(' ')
      .map((k) => `study:${k}`),
  ),
  ...UNITS,
  ...grid(
    [frontier, frontierHd],
    7,
    1,
    'hammer-guard dwarf-gunner dwarf-mortar wolf bear ogre stone-warden'.split(' '),
  ),
  ...grid([hiring, hiringHd], 2, 1, ['mercenaryCamp', 'lordAltar']),
  ...grid([pact, pactHd], 2, 1, ['caldera', 'colossus']),
  ...grid(
    [woodland, woodlandHd],
    7,
    1,
    'woodland-pikeman net-hunter ivory-priestess tomb-oak tusk-boar web-spider iron-stag-beetle'.split(' '),
  ),
  ...grid([stag, stagHd], 1, 1, ['crown-stag']),
  ...Object.assign({}, ...STILLS.map((s) => grid(...s))),
  ...grid([court, courtHd], 6, 1, [...COURT_TROOPS, ...COURT_PACT]),
  ...grid([calamity, calamityHd], 6, 2, [
    ...NEST_KEYS,
    ...'bone-emperor abyss-mother fallen-emperor eclipsed-god pale-widow blood-ancestor runaway-god'.split(' '),
  ]),
  ...{ zombie: UNITS['foe:walker'], ...BUILDINGS },
  ...grid([siege2, siege2Hd], 4, 1, ['mortar', 'foe:witch', 'totem', 'pit']),
  ...grid([warehouse, warehouse], 1, 1, ['warehouse']),
  ...grid([masonry, masonryHd], 2, 1, ['house2', 'catapult2']),
  ...grid([keeps, keepsHd], 2, 1, ['cc2', 'cc3']),
  ...grid([siege, siegeHd], 2, 1, ['frost', 'gate']),
  ...ITEMS_BASIC,
  ...ITEMS_RARE,
  ...COMBAT,
  ...STONES_STATUS,
  ...SKILLS_EXTRA,
  ...LICH,
  ...grid(
    [forge, forgeHd],
    3,
    4,
    MAT_KEYS.map((k) => `mat:${k}`),
  ),
  ...grid([ward, wardHd], 1, 1, ['status:ward']),
  'stat:flame': STONES_STATUS['status:burn'],
  'status:dmg2x': COMBAT['atk:chaos'],
  ...grid([swordmaster, swordmasterHd], 4, 2, [
    'windwalk',
    'dash',
    'critstrike',
    'bloodlust',
    'bladestorm',
    '',
    'art:blademaster',
    'status:haste',
  ]),
  ...grid(
    [heirlooms, heirloomsHd],
    3,
    3,
    'solar raven lion wing rampart dusk legate laurel dread'.split(' ').map((k) => `leg:${k}`),
  ),
  ...grid(
    [signatures, signaturesHd],
    3,
    2,
    'leg:rift leg:resolve leg:cyclone leg:mirror leg:marrow leg:drake'.split(' '),
  ),
  ...grid(
    [regalia, regaliaHd],
    3,
    2,
    'wind:0 wind:1 wind:2 winter:0 winter:1 winter:2'.split(' ').map((k) => `set:${k}`),
  ),
  ...grid([relics, relicsHd], 5, 3, [
    'frostOrb',
    'vampMask',
    'scrollHaste',
    'scrollTp',
    'gear:hammer',
    'gear:longsword',
    'gear:greatsword',
    'gear:quiver',
    'gear:greaves',
    'leg:quake',
    'leg:bastion',
    'leg:tempest',
    'leg:gale',
    'leg:rime',
    'leg:glacier',
  ]),
  ...grid(
    [talents, talentsHd],
    8,
    4,
    '坚韧 远射 贯穿 余烬 广域 速射 沉着 致命 铁壁 重铠 余震 裂甲 匠心 迅击 坚守 重锤 疾影 血战 连斩 剑气 嗜血 无双 残影 剑神 冰甲 死灵潮 极寒 噬魂 凋零 符文速 永冬 冰龙王'
      .split(' ')
      .map((k) => `talent:${k}`),
  ),
};
/** Every atlas once, in the density asked for. */
export const sheets = (hd: boolean): string[] => [...new Set(Object.values(ART).map((t) => (hd ? t.hd : t.sheet)))];
/** Returns the painterly WebP atlas tile for `name`, or undefined for pure vector UI icons. */
export function artOf(name: string): ArtTile | undefined {
  return ART[name];
}
