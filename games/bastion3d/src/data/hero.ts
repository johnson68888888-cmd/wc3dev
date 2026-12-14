// Hero rules: one at a time, levels from kills nearby, the inventory, shopping at the altar; the hero kinds the altar
// summons. Balance changes go here.
import type { GearKey } from './affixes.ts';
import { FLAMEBLADE, FORGESHIELD, FROSTCROWN, MORNINGSTAR } from './artifact.ts';
import type { SkillKey, TalentTier } from './skills.ts';
import { BLADE_TALENTS, IRON_TALENTS, LICH_TALENTS, TALENTS } from './skills.ts';
import type { UnitKey } from './units.ts';

export const HERO = {
  maxLevel: 10,
  /** total xp needed for level n + 2 (index n): level 2 at xpTo[0] */
  xpTo: [160, 380, 680, 1080, 1600, 2260, 3060, 4000, 5100],
  /** a zombie killed within xpRange m of the hero (by anyone) gives xpPerHp × its full hp */
  xpRange: 18,
  xpPerHp: 0.08,
  /** reviving a fallen hero costs this fraction of the summon cost (level and items are kept) */
  revive: 0.6,
  /** equipment slots, one per GEAR_SLOTS entry (data/affixes.ts): stats, sets, legends, curses */
  slots: 6,
  /** passive backpack slots after them (gear storage only: no carried stats or effects) */
  bagSlots: 6,
  /** consumable bar slots last (potions and scrolls, the item hotkeys) */
  potSlots: 3,
  /** the hero buys and sells within shopR m of a shop's edge; selling refunds `sell` of the price */
  shopR: 6,
  sell: 0.5,
  /** the fallen hero's body lies this many s, then vanishes (it does not rise) */
  bodyT: 3,
} as const;
/** First backpack slot and first consumable slot in G.hero.items. */
export const BAG0 = HERO.slots;
export const POT0 = HERO.slots + HERO.bagSlots;
export const HERO_TOTAL_SLOTS = POT0 + HERO.potSlots;

/** A hero kind's artifact (data/artifact.ts): what it is and what crafting it at an altar takes. */
export interface ArtifactDef {
  name: string;
  codexId: string;
  base: GearKey;
  q: number;
  heroLv: number;
  essence: number;
  gold: number;
}
/** One hero kind: its unit (base stats), its skills in hotkey order (the ultimate, learnt by level, among them), its
 *  talent tiers and the artifact it crafts at an altar (none yet for some kinds). */
export interface HeroKindDef {
  unit: UnitKey;
  skills: readonly SkillKey[];
  ult: SkillKey;
  /** the aura skill a talent's auraR widens */
  aura: SkillKey;
  talents: readonly TalentTier[];
  artifact?: ArtifactDef;
}

/** The heroes an altar summons, by kind (one hero per game; it keeps its kind across lives). */
export const HEROES = {
  watcher: {
    unit: 'hero',
    skills: ['pierce', 'flare', 'aura', 'instinct', 'dawn'],
    ult: 'dawn',
    aura: 'aura',
    talents: TALENTS,
    artifact: MORNINGSTAR,
  },
  iron: {
    unit: 'iron',
    skills: ['stomp', 'bulwark', 'mend', 'cleave', 'unbowed'],
    ult: 'unbowed',
    aura: 'mend',
    talents: IRON_TALENTS,
    artifact: FORGESHIELD,
  },
  blademaster: {
    unit: 'blademaster',
    skills: ['windwalk', 'dash', 'critstrike', 'bloodlust', 'bladestorm'],
    ult: 'bladestorm',
    aura: 'bloodlust',
    talents: BLADE_TALENTS,
    artifact: FLAMEBLADE,
  },
  lichking: {
    unit: 'lichking',
    skills: ['frostnova', 'raiseghoul', 'frostmourne', 'deathaura', 'frostwyrm'],
    ult: 'frostwyrm',
    aura: 'deathaura',
    talents: LICH_TALENTS,
    artifact: FROSTCROWN,
  },
} as const satisfies Record<string, HeroKindDef>;
export type HeroKind = keyof typeof HEROES;
/** Hero kinds in altar order (the altar's train page). */
export const HERO_KINDS = Object.keys(HEROES) as HeroKind[];
