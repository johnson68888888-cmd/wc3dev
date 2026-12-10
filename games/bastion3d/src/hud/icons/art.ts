// Painterly WebP sprite-atlas map for portraits (allies, monsters, buildings), items, stones, statuses, skills & stats.
import iconsCombat from '../../assets/icons/icons-combat.webp';
import iconsLich from '../../assets/icons/icons-lich.webp';
import iconsSkillsExtra from '../../assets/icons/icons-skills-extra.webp';
import iconsStonesStatus from '../../assets/icons/icons-stones-status.webp';
import itemsBasic from '../../assets/icons/items-basic.webp';
import itemsRare from '../../assets/icons/items-rare.webp';
import portraitsAllies from '../../assets/icons/portraits-allies.webp';
import portraitsBuildings from '../../assets/icons/portraits-buildings.webp';
import portraitsMonsters from '../../assets/icons/portraits-monsters.webp';

export interface ArtTile {
  readonly sheet: string;
  readonly cols: number;
  readonly rows: number;
  readonly col: number;
  readonly row: number;
}

const grid = (sheet: string, cols: number, rows: number, names: readonly string[]): Record<string, ArtTile> => {
  const out: Record<string, ArtTile> = {};
  for (let i = 0; i < names.length; i++) {
    out[names[i]] = { sheet, cols, rows, col: i % cols, row: Math.floor(i / cols) };
  }
  return out;
};

const ALLIES = grid(portraitsAllies, 3, 2, ['hero', 'iron', 'ranger', 'sniper', 'guardsman', 'firebearer']);

const MONSTERS = grid(portraitsMonsters, 3, 3, [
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

const BUILDINGS = grid(portraitsBuildings, 4, 4, [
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

const ITEMS_BASIC = grid(itemsBasic, 4, 4, [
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

const ITEMS_RARE = grid(itemsRare, 4, 4, [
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

const COMBAT = grid(iconsCombat, 4, 4, [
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

const STONES_STATUS = grid(iconsStonesStatus, 4, 4, [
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

const SKILLS_EXTRA = grid(iconsSkillsExtra, 4, 4, [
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

const LICH = grid(iconsLich, 3, 3, [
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
};

/** Returns the painterly WebP atlas tile for `name`, or undefined for pure vector UI icons. */
export function artOf(name: string): ArtTile | undefined {
  return ART[name];
}
