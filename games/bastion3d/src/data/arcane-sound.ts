// Cards, the grimoire and the eclipsed sun have separate cues. The court's smaller units share weapon sounds.
// Each note specifies the clip, level and role: common (0), skill (1), the master's own (2), cut by a blow (3).
import type { Cue } from '@wc3dev/sfx';
import type { SFX_CASTS } from '../assets/sfx/sfx-casts.ts';
import type { SFX_COMBAT } from '../assets/sfx/sfx-combat.ts';
import type { SFX_SKY } from '../assets/sfx/sfx-sky.ts';
import { blowCue, chargeCue, type SoundRows } from './cast-sound.ts';

const OWN = 2;
const CUT_OFF = 3;
type Clip = keyof typeof SFX_COMBAT | keyof typeof SFX_CASTS | keyof typeof SFX_SKY;
export type ArcaneNote = readonly [clip: Clip, vol: number, kind: 0 | 1 | 2 | 3];
export function arcaneCue([, vol, kind]: ArcaneNote): Cue {
  if (kind === CUT_OFF) return { ...chargeCue('arcane'), vol };
  if (kind === OWN) return { ...blowCue('arcane'), vol };
  return kind ? { gap: 150, tier: 2, vol, jitter: 0.04, duck: [0.75, 0.5] } : { gap: 80, tier: 1, vol, jitter: 0.06 };
}
const ARCANE_SIGNS: Readonly<Record<string, ArcaneNote>> = {
  'hit-star': ['sky:spark', 0.6, 0],
  'hit-page': ['sky:blade', 0.35, 0],
  'hit-feather': ['sky:flame', 0.5, 0],
  'hit-ember': ['sky:flame', 0.35, 0],
  'hit-fireball': ['sky:blast', 0.6, 0],
  'hit-cone': ['sky:pin', 0.55, 0],
  'hit-icicle': ['sky:pin', 0.35, 0],
  'hit-shard': ['sky:pin', 0.5, 0],
  'hit-arrow': ['court:pierce', 0.4, 0],
  'hit-boulder': ['sky:punch', 0.35, 0],
  dealt: ['arc-dealt', 0.5, 0],
  cardblade: ['arc-cardblade', 0.95, 1],
  cardflame: ['arc-cardflame', 0.85, 1],
  cardbolt: ['arc-cardbolt', 0.9, 1],
  laid: ['arc-laid', 0.45, 0],
  sprung: ['arc-sprung', 0.8, 1],
  trapblow: ['arc-trapblow', 0.95, 1],
  traded: ['arc-traded', 0.7, 1],
  tossed: ['arc-tossed', 0.5, 0],
  seal: ['arc-seal', 0.95, 1],
  unseal: ['arc-unseal', 1, 1],
  pounced: ['arc-pounced', 0.95, 1],
  ripped: ['arc-ripped', 0.8, 0],
  landed: ['arc-landed', 1, 2],
  roar: ['arc-roar', 1, 2],
  swept: ['arc-swept', 1, 2],
  turn: ['arc-turn', 0.9, 3],
  bloom: ['arc-bloom', 1, 2],
  gather: ['arc-gather', 0.9, 3],
  crowned: ['arc-crowned', 1, 2],
  stroke: ['arc-stroke', 0.75, 1],
  leaf: ['arc-leaf', 0.85, 1],
  slapped: ['arc-slapped', 1, 1],
  charged: ['arc-charged', 0.85, 1],
  sheet: ['arc-sheet', 1, 1],
  peakbolts: ['arc-peakbolts', 0.9, 1],
  opened: ['arc-opened', 0.95, 2],
  risen: ['arc-risen', 1, 2],
  shut: ['arc-shut', 1, 2],
  disc: ['arc-disc', 0.9, 1],
  cardshot: ['arc-cardshot', 0.6, 0],
  suncards: ['arc-suncards', 0.7, 1],
  sunice: ['arc-sunice', 0.7, 1],
  well: ['arc-well', 0.8, 1],
  collapse: ['arc-collapse', 0.95, 1],
  stepout: ['arc-stepout', 0.9, 1],
  thousand: ['arc-thousand', 0.9, 1],
  stepin: ['arc-stepin', 0.5, 1],
  sundered: ['arc-sundered', 1, 2],
  trinity: ['arc-trinity', 0.9, 1],
  sunfall: ['arc-sunfall', 1, 2],
  conduct: ['sky:spark', 0.5, 0],
  steam: ['sky:gust', 0.6, 0],
  six: ['sky:gather', 0.6, 1],
  replay: ['sky:bolt', 1, 1],
  firewall: ['sky:breath', 0.55, 1],
  firewind: ['sky:gust', 0.9, 1],
  wings: ['sky:flame', 0.9, 1],
  fold: ['sky:siege', 0.95, 1],
  emberburst: ['sky:blast', 0.6, 0],
  tundra: ['sky:crystal', 0.8, 1],
  lance: ['sky:crystal', 0.4, 0],
  burial: ['sky:rift', 0.8, 1],
  shatter: ['sky:shatter', 1, 1],
  fist: ['sky:punch', 0.8, 0],
  law: ['sky:pulse', 0.7, 1],
  dent: ['sky:pin', 0.4, 0],
  ram: ['sky:slam', 0.8, 1],
  court: ['sky:lift', 0.8, 1],
  volley: ['sky:rail', 1, 1],
  finger: ['sky:bolt', 0.6, 0],
  cage: ['sky:coil', 0.8, 1],
  pierce: ['sky:lance', 0.8, 1],
  converge: ['sky:gather', 0.8, 1],
  downfall: ['sky:doom', 1, 1],
  masks: ['sky:part', 0.6, 1],
  gate: ['sky:rift', 0.6, 1],
  phantom: ['sky:pulse', 0.5, 0],
  snip: ['sky:blade', 0.25, 0],
  rifts: ['sky:rift', 0.9, 1],
  muster: ['sky:mend', 0.9, 1],
  link: ['sky:chain', 0.45, 0],
  firering: ['sky:flame', 0.6, 0],
  drawn: ['sky:bolt', 0.4, 0],
  coldfan: ['sky:gust', 0.5, 0],
  longshot: ['court:pierce', 0.7, 0],
  knuckle: ['sky:punch', 0.45, 0],
  guard: ['sky:pulse', 0.4, 0],
  ray: ['sky:mend', 0.4, 0],
  hymn: ['sky:mend', 0.55, 0],
  'cast-T05': ['sky:rail', 1, 1],
  swelling: ['sky:gather', 0.6, 1],
  upheaval: ['sky:doom', 0.9, 1],
  omen: ['sky:gather', 0.7, 1],
  doom: ['sky:siege', 0.7, 0],
  cataclysm: ['sky:doom', 1, 2],
  breath: ['sky:flame', 1, 1],
  skybolt: ['sky:bolt', 1, 1],
  comet: ['sky:gust', 0.7, 0],
  glacier: ['sky:slam', 1, 1],
  backlash: ['sky:slam', 1, 1],
  domeup: ['sky:pulse', 0.6, 0],
};
/** The same page geometry carries ice (size 0) or lightning (size 1). */
export function arcaneNote(kind: string, size: number): ArcaneNote | undefined {
  if (size === 1 && kind === 'leaf') return ARCANE_SIGNS.charged;
  if (size === 1 && kind === 'slapped') return ARCANE_SIGNS.sheet;
  return ARCANE_SIGNS[kind];
}

export const ARCANE_MOVES: Readonly<Record<string, SoundRows<ArcaneNote>>> = {
  'F1.Ultimate': [
    [0.3, ['arc-five', 0.8, 1]],
    [1.02, ['arc-gate', 0.95, 2]],
  ],
  'S03A.Ultimate': [
    [0.25, ['arc-read', 0.7, 1]],
    [2.24, ['arc-close', 0.79, 1]],
  ],
  'S07.Ultimate': [
    [0.2, ['arc-black', 0.85, 3]],
    [2.2, ['arc-descend', 0.8, 1]],
  ],
  'E03R.Charge': [[0.3, ['sky:swing', 0.6, 1]]],
  'E04R.Ultimate': [[0.1, ['sky:coil', 0.7, 1]]],
};
