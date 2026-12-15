// Painterly WebP sprite-atlas map for portraits (allies, monsters, buildings), items, stones, statuses, skills & stats.

import iconsCombatHd from '../../assets/icons/2x/icons-combat.webp';
import iconsLichHd from '../../assets/icons/2x/icons-lich.webp';
import iconsSkillsExtraHd from '../../assets/icons/2x/icons-skills-extra.webp';
import iconsStonesStatusHd from '../../assets/icons/2x/icons-stones-status.webp';
import itemsBasicHd from '../../assets/icons/2x/items-basic.webp';
import itemsRareHd from '../../assets/icons/2x/items-rare.webp';
import portraitsAlliesHd from '../../assets/icons/2x/portraits-allies.webp';
import portraitsBuildingsHd from '../../assets/icons/2x/portraits-buildings.webp';
import portraitsHordeHd from '../../assets/icons/2x/portraits-horde.webp';
import portraitsMonstersHd from '../../assets/icons/2x/portraits-monsters.webp';
import iconsCombat from '../../assets/icons/icons-combat.webp';
import iconsLich from '../../assets/icons/icons-lich.webp';
import iconsSkillsExtra from '../../assets/icons/icons-skills-extra.webp';
import iconsStonesStatus from '../../assets/icons/icons-stones-status.webp';
import itemsBasic from '../../assets/icons/items-basic.webp';
import itemsRare from '../../assets/icons/items-rare.webp';
import portraitsAllies from '../../assets/icons/portraits-allies.webp';
import portraitsBuildings from '../../assets/icons/portraits-buildings.webp';
import portraitsHorde from '../../assets/icons/portraits-horde.webp';
import portraitsMonsters from '../../assets/icons/portraits-monsters.webp';

/** sheet: the atlas; hd: the same atlas at twice the pixels, drawn when the screen is dense (ui-zoom.ts hiDpi). */
export interface ArtTile {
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
  for (let i = 0; i < names.length; i++) {
    out[names[i]] = { sheet, hd, cols, rows, col: i % cols, row: Math.floor(i / cols) };
  }
  return out;
};

const ALLIES = grid([portraitsAllies, portraitsAlliesHd], 3, 2, [
  'hero',
  'iron',
  'ranger',
  'sniper',
  'guardsman',
  'firebearer',
]);

const MONSTERS = grid([portraitsMonsters, portraitsMonstersHd], 3, 3, [
  'foe:walker',
  'foe:runner',
  'foe:fat',
  'foe:boss',
  'foe:elite',
  'foe:champion',
  'foe:bloat',
  'foe:ram',
  'foe:leader',
]);

const BUILDINGS = grid([portraitsBuildings, portraitsBuildingsHd], 4, 4, [
  'cc',
  'house',
  'saw',
  'wall',
  'swall',
  'tower',
  'ballista',
  'catapult',
  'lookout',
  'well',
  'oil',
  'barracks',
  'altar',
  'shop',
  'brazier',
  'crest',
]);

const ITEMS_BASIC = grid([itemsBasic, itemsBasicHd], 4, 4, [
  'sword',
  'armor',
  'boots',
  'scope',
  'gloves',
  'blade',
  'cloak',
  'potion',
  'gear:bow',
  'gear:crossbow',
  'gear:mail',
  'gear:shield',
  'gear:helm',
  'gear:amulet',
  'gear:ring',
  'gear:boots',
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
  'set:hunter:0',
  'set:hunter:1',
  'set:hunter:2',
  'special:blade',
  'set:wall:0',
  'set:wall:1',
  'set:wall:2',
  'special:box',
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
  'curse:thirst',
  'curse:bleed',
  'stat:range',
  'stat:rate',
  'stat:speed',
  'stat:crit',
]);

const STONES_STATUS = grid([iconsStonesStatus, iconsStonesStatusHd], 4, 4, [
  'stone:fire',
  'stone:life',
  'stone:iron',
  'stone:swift',
  'stone:hawk',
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
  'lichking',
  'ghoul',
  'frostnova',
  'raiseghoul',
  'frostmourne',
  'deathaura',
  'frostwyrm',
  'status:freeze',
  'art:lichking',
]);

const ART: Readonly<Record<string, ArtTile>> = {
  ...ALLIES,
  ...MONSTERS,
  zombie: MONSTERS['foe:walker'],
  ...BUILDINGS,
  ...ITEMS_BASIC,
  ...ITEMS_RARE,
  ...COMBAT,
  ...STONES_STATUS,
  ...SKILLS_EXTRA,
  ...LICH,
  'stat:flame': STONES_STATUS['status:burn'],
  'status:haste': SKILLS_EXTRA.aura,
  'status:dmg2x': COMBAT['atk:chaos'],
  'gear:hammer': SKILLS_EXTRA.stomp,
  'gear:longsword': COMBAT['atk:normal'],
  'gear:greatsword': LICH.frostmourne,
  'leg:quake': SKILLS_EXTRA.cleave,
  'leg:bastion': SKILLS_EXTRA.bulwark,
  'leg:tempest': ITEMS_RARE['special:blade'],
  'leg:gale': COMBAT['stat:speed'],
  'leg:rime': LICH['status:freeze'],
  'leg:glacier': LICH.frostnova,
  'gear:quiver': SKILLS_EXTRA.pierce,
  'gear:greaves': ITEMS_BASIC['gear:boots'],
  frostOrb: STONES_STATUS['status:slow'],
  vampMask: COMBAT['curse:bleed'],
  scrollHaste: SKILLS_EXTRA.aura,
  scrollTp: SKILLS_EXTRA.dawn,
  blademaster: ITEMS_RARE['special:blade'],
  windwalk: COMBAT['stat:speed'],
  dash: SKILLS_EXTRA.pierce,
  critstrike: COMBAT['stat:crit'],
  bloodlust: COMBAT['curse:thirst'],
  bladestorm: SKILLS_EXTRA.cleave,
  'art:blademaster': ITEMS_RARE['special:blade'],
  dock: BUILDINGS.shop,
  ...grid([portraitsHorde, portraitsHordeHd], 2, 2, ['hive', 'nest', 'spike', 'pool']),
};

/** Returns the painterly WebP atlas tile for `name`, or undefined for pure vector UI icons. */
export function artOf(name: string): ArtTile | undefined {
  return ART[name];
}
