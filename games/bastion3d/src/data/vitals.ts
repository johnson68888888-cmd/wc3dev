// Health and mana regeneration per unit kind, and hero attributes (strength, agility, intelligence): each kind's
// points at level 1, what it gains per level and what a point gained past level 1 adds. Balance changes go here.

import { t } from '../i18n/t.ts';
import type { HeroKind } from './hero.ts';
import type { SkillKey } from './skills.ts';

/** Regeneration and mana a unit kind starts with (its level-1 values for heroes). */
export interface Vitals {
  /** hp regained per s, always, while the soldier can be healed */
  regen: number;
  /** mana pool (heroes; 0: no mana) */
  mana: number;
  /** mana regained per s */
  manaRegen: number;
}
const NONE = { mana: 0, manaRegen: 0 } as const;
/** Per unit kind; a hero's numbers are its level-1 ones and match its attributes (vitals.test.ts). */
export const VITALS = {
  mortar: { regen: 0.25, ...NONE },
  priest: { regen: 0.25, ...NONE },
  ranger: { regen: 0.25, ...NONE },
  sniper: { regen: 0.25, ...NONE },
  hero: { regen: 1.05, mana: 225, manaRegen: 1.1 },
  iron: { regen: 1.45, mana: 225, manaRegen: 1.1 },
  blademaster: { regen: 1.2, mana: 240, manaRegen: 1.15 },
  lichking: { regen: 1.4, mana: 270, manaRegen: 1.25 },
  'crown-stag': { regen: 1, ...NONE },
  'tomb-oak': { regen: 0.5, ...NONE },
  caldera: { regen: 1, ...NONE },
  'abyss-empress': { regen: 1, ...NONE },
  'drowned-guard': { regen: 0.5, ...NONE },
  'reef-pincer': { regen: 0.5, ...NONE },
  'tide-priest': { regen: 0.25, ...NONE },
  'ray-hunter': { regen: 0.25, ...NONE },
  'scarlet-veil': { regen: 0.25, ...NONE },
  'steel-guard': { regen: 0.5, ...NONE },
  'sky-falcon': { regen: 0.25, ...NONE },
  'storm-wolf': { regen: 0.5, ...NONE },
  'sky-mender': { regen: 0.25, ...NONE },
  'rift-scorpion': { regen: 0.5, ...NONE },
  'sky-arbiter': { regen: 0.5, ...NONE },
  'mountain-titan': { regen: 0.5, ...NONE },
  'star-drake': { regen: 0.5, ...NONE },
  'sky-emperor': { regen: 1, ...NONE },
  'sky-ascended': { regen: 1, ...NONE },
  'flame-adept': { regen: 0.25, ...NONE },
  'storm-adept': { regen: 0.25, ...NONE },
  'frost-adept': { regen: 0.25, ...NONE },
  'star-archer': { regen: 0.25, ...NONE },
  'rune-guard': { regen: 0.5, ...NONE },
  'dawn-sister': { regen: 0.25, ...NONE },
  'pyre-magister': { regen: 0.5, ...NONE },
  'frost-saint': { regen: 0.5, ...NONE },
  'star-archon': { regen: 0.5, ...NONE },
  'thunder-arbiter': { regen: 0.5, ...NONE },
  'time-weaver': { regen: 0.5, ...NONE },
  'arcane-lord': { regen: 1, ...NONE },
  'arcane-goddess': { regen: 1, ...NONE },
  'arcane-empress': { regen: 1, ...NONE },
  'woodland-pikeman': { regen: 0.5, ...NONE },
  'net-hunter': { regen: 0.25, ...NONE },
  'ivory-priestess': { regen: 0.25, ...NONE },
  'hammer-guard': { regen: 0.5, ...NONE },
  'dwarf-gunner': { regen: 0.25, ...NONE },
  'dwarf-mortar': { regen: 0.25, ...NONE },
  colossus: { regen: 0.5, ...NONE },
  ghoul: { regen: 0.5, ...NONE },
  guardsman: { regen: 0.5, ...NONE },
  firebearer: { regen: 0.25, ...NONE },
} as const satisfies Record<string, Vitals>;

export type Attr = 'str' | 'agi' | 'int';
export const ATTRS: readonly Attr[] = ['str', 'agi', 'int'];
export const ATTR_NAME: Readonly<Record<Attr, string>> = { str: t`力量`, agi: t`敏捷`, int: t`智力` };
/** What one attribute point adds: strength hp and regen, agility armor and attack speed (share of attacks per s),
 *  intelligence mana and mana regen; the hero's primary attribute also adds dmg. Level-1 points are already in the
 *  unit's base numbers (data/units.ts, VITALS): only points gained by levelling add these. */
export const PER_POINT = { hp: 25, regen: 0.05, armor: 0.3, aspd: 0.02, mana: 15, manaRegen: 0.05, dmg: 2 } as const;
/** Base regen before strength and base mana regen before intelligence (level 1 = these + points × PER_POINT). */
export const VITAL_BASE = { regen: 0.25, manaRegen: 0.35 } as const;

export interface HeroAttrs {
  primary: Attr;
  /** points at level 1 */
  base: Readonly<Record<Attr, number>>;
  /** points gained per level */
  gain: Readonly<Record<Attr, number>>;
}
export const HERO_ATTRS = {
  watcher: { primary: 'agi', base: { str: 16, agi: 22, int: 15 }, gain: { str: 2.2, agi: 3, int: 1.8 } },
  iron: { primary: 'str', base: { str: 24, agi: 12, int: 15 }, gain: { str: 3, agi: 1.5, int: 1.8 } },
  blademaster: { primary: 'agi', base: { str: 19, agi: 23, int: 16 }, gain: { str: 2.4, agi: 3, int: 1.6 } },
  lichking: { primary: 'str', base: { str: 23, agi: 14, int: 18 }, gain: { str: 3, agi: 1.5, int: 2 } },
} as const satisfies Record<HeroKind, HeroAttrs>;

/** Mana each active skill costs per cast (passive skills cost none). */
export const SKILL_MANA = {
  pierce: 60,
  flare: 85,
  dawn: 150,
  stomp: 70,
  bulwark: 50,
  unbowed: 125,
  windwalk: 50,
  dash: 60,
  bladestorm: 150,
  frostnova: 75,
  raiseghoul: 70,
  frostwyrm: 175,
} as const satisfies Partial<Record<SkillKey, number>>;
