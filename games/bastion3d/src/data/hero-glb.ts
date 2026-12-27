// Skinned mocap GLB units (守夜人 `hero`, 铸铁守卫 `iron`, 烈刃剑圣 `blademaster`, 霜誓骑士 `lichking`, 食尸鬼 `ghoul`).
import { HERO_ANIM } from '../sim/anim-mode.ts';
import type { UnitKey } from './units.ts';

/** Units drawn as skinned Hunyuan + Mixamo GLBs instead of instanced crowds (hero-glb-view.ts). */
export const GLB_HERO_KEYS = ['hero', 'iron', 'blademaster', 'lichking', 'ghoul'] as const;
export type GlbHeroKey = (typeof GLB_HERO_KEYS)[number];
/** Joints of the largest rig; smaller ones are padded to it. */
export const RIG_JOINTS = 65;

/** Units drawn as instanced crowd figures: all but the skinned GLB heroes. */
export type CrowdKey = Exclude<
  UnitKey,
  | GlbHeroKey
  | import('./frontier.ts').Hire
  | import('./lords.ts').LordUnit
  | import('./sky-wild.ts').SkyKey
  | import('./arcane-wild.ts').ArcaneKey
>;

/** One prop mounted on a rig bone: local +Y (`up`) and +Z (`front`) axes in bone space, offset (m), scale, glow. */
export interface PropSocket {
  bone: string;
  up: readonly [number, number, number];
  front: readonly [number, number, number];
  pos: readonly [number, number, number];
  scale: number;
  glow: number;
}

/** A cast pose: `clip` plays from `start` s at `speed` x so impact / apex aligns with HERO_VIEW.cast release. */
interface GlbHeroCast {
  clip: string;
  start: number;
  speed: number;
  /** True for sustained channeling casts (e.g. bladestorm) that wrap around the clip duration. */
  loop?: boolean;
}

/**
 * Full view spec for a skinned mocap hero:
 * - `perSc`: drawn height (m, bind pose) per unit of the unit's `sc`.
 * - `bodyGlow` / `glowGain`: emissive strength of the body mesh and how much a cast's rune glow brightens it.
 * - `souls`: the frost knight's 魂火 stacks brighten and grow it (data/summon-growth.ts SOUL_LOOK).
 * - `stealth`: shifts albedo to spectral cyan & boosts emissive glow during windwalk (opaque, zero extra pipelines).
 * - `upper`: bone-track regex for the upper-body layer, so `upperOnly` casts play over walking legs.
 * - `walk`: clip name, ground speed (m/s) it was keyed at, and playback rate bounds.
 * - `attack`: clip time of the blow (`hit`, synced to the sim's shot), lead-in, fresh start, catch-up rate, min rate.
 * - `hit`: flinch trigger window (s), hold time (s), and cooldown gap (s).
 * - `fade`: cross-fade durations (s) for strikes (`strike`), casts/death (`cast`), and other transitions (`other`).
 */
export interface GlbHeroSpec {
  name: string;
  clips: readonly string[];
  /** Max concurrent instances pooled from one shared mesh/material (default 1). */
  pool?: number;
  perSc: number;
  /** Bind-pose height with mounted props. Checked against the shipped rig by rest-height.test. */
  restH: number;
  bodyGlow: number;
  glowGain: number;
  souls?: boolean;
  stealth?: boolean;
  props: readonly PropSocket[];
  upper: RegExp;
  upperOnly: readonly string[];
  walk: { clip: string; natural: number; min: number; max: number };
  moving: number;
  speedEase: number;
  attack: { hit: number; lead: number; fresh: number; catchUp: number; minRate: number };
  hit: { window: number; hold: number; gap: number };
  fade: { strike: number; cast: number; other: number };
  casts: Readonly<Record<number, GlbHeroCast>>;
}

export const GLB_HEROES: Readonly<Record<GlbHeroKey, GlbHeroSpec>> = {
  hero: {
    name: 'ranger',
    restH: 1.7812842576652987,
    clips: ['Idle', 'Walk', 'Attack', 'Cast', 'Hit', 'Die'],
    perSc: 1.98,
    bodyGlow: 3.0,
    glowGain: 0.3,
    props: [
      {
        bone: 'hand_l',
        up: [-0.99, 0.02, -0.13],
        front: [0.12, -0.3, -0.95],
        pos: [0.01, 0.08, 0.015],
        scale: 1.0,
        glow: 3.6,
      },
    ],
    upper: /^(mixamorig:)?(Spine|spine|chest|neck|head|(Left|Right)(Shoulder|Hand)|(upperarm|forearm|hand)_[lr])/,
    upperOnly: ['Cast'],
    walk: { clip: 'Walk', natural: 3.55, min: 0.7, max: 1.8 },
    moving: 0.7,
    speedEase: 8,
    attack: { hit: 1.06, lead: 0.14, fresh: 0.35, catchUp: 12, minRate: 0.35 },
    hit: { window: 0.15, hold: 0.65, gap: 1.2 },
    fade: { strike: 0.09, cast: 0.1, other: 0.15 },
    casts: {
      [HERO_ANIM.pierce]: { clip: 'Cast', start: 1.38, speed: 2.36 },
      [HERO_ANIM.flare]: { clip: 'Cast', start: 1.44, speed: 2.3 },
      [HERO_ANIM.dawn]: { clip: 'Cast', start: 1.1, speed: 2.5 },
      [HERO_ANIM.awaken]: { clip: 'Cast', start: 1, speed: 1.12 },
    },
  },
  blademaster: {
    name: 'blademaster',
    restH: 1.9018378848225015,
    clips: ['Idle', 'Walk', 'Attack', 'Spin', 'Cast', 'Hit', 'Die'],
    perSc: 2.02,
    bodyGlow: 3.2,
    glowGain: 0.3,
    stealth: true,
    props: [
      {
        bone: 'hand_r',
        up: [0.974, 0.185, -0.132],
        front: [0.126, 0.042, 0.991],
        pos: [0, 0.104, 0.028],
        scale: 1.0,
        glow: 3.8,
      },
    ],
    upper: /^(mixamorig:)?(Spine|spine|chest|neck|head|(Left|Right)(Shoulder|Hand)|(upperarm|forearm|hand)_[lr])/,
    upperOnly: ['Cast'],
    walk: { clip: 'Walk', natural: 4.35, min: 0.7, max: 1.9 },
    moving: 0.7,
    speedEase: 9,
    attack: { hit: 0.73, lead: 0.1, fresh: 0.2, catchUp: 12, minRate: 0.32 },
    hit: { window: 0.15, hold: 0.65, gap: 1.2 },
    fade: { strike: 0.08, cast: 0.09, other: 0.14 },
    casts: {
      [HERO_ANIM.windwalk]: { clip: 'Cast', start: 0.07, speed: 1.8 },
      [HERO_ANIM.dash]: { clip: 'Cast', start: 1.1, speed: 3 },
      [HERO_ANIM.bladestorm]: { clip: 'Spin', start: 0.3, speed: 2.2, loop: true },
      [HERO_ANIM.awaken]: { clip: 'Cast', start: 0.5, speed: 1.05 },
    },
  },
  lichking: {
    name: 'frost-knight',
    restH: 2.1999829276556544,
    clips: ['Idle', 'Walk', 'WalkFast', 'Attack', 'Hit', 'Slam', 'Die', 'Snap'],
    perSc: 2.04,
    bodyGlow: 3.2,
    glowGain: 0.25,
    props: [
      {
        bone: 'hand_r',
        up: [0.105, -0.099, -0.99],
        front: [0.855, -0.5, 0.141],
        pos: [0.06, 0.087, -0.015],
        scale: 1.06,
        glow: 3.5,
      },
    ],
    upper:
      /^(mixamorig)?(Spine|spine|chest|neck|head|HeadTop_End|Left(Shoulder|HandIndex\d)|upperarm_l|forearm_l|hand_l)\./,
    upperOnly: ['Snap'],
    walk: { clip: 'WalkFast', natural: 3.71, min: 0.6, max: 1.5 },
    moving: 0.8,
    speedEase: 8,
    attack: { hit: 0.56, lead: 0.08, fresh: 0.2, catchUp: 12, minRate: 0.3 },
    hit: { window: 0.15, hold: 0.7, gap: 1.2 },
    fade: { strike: 0.09, cast: 0.1, other: 0.16 },
    casts: {
      [HERO_ANIM.frostnova]: { clip: 'Slam', start: 0.38, speed: 2 },
      [HERO_ANIM.raiseghoul]: { clip: 'Snap', start: 0.32, speed: 1 },
      [HERO_ANIM.frostwyrm]: { clip: 'Snap', start: 0.24, speed: 1 },
      [HERO_ANIM.awaken]: { clip: 'Slam', start: 0.1, speed: 0.9 },
    },
  },
  iron: {
    name: 'iron-guard',
    restH: 1.9214174642684358,
    clips: ['Idle', 'Walk', 'Attack', 'Slam', 'Cast', 'Hit', 'Die'],
    perSc: 2.02,
    bodyGlow: 2.8,
    glowGain: 0.25,
    props: [
      {
        bone: 'hand_r',
        up: [0.95, 0.22, 0.22],
        front: [-0.24, 0.04, 0.97],
        pos: [-0.01, 0.085, 0.015],
        scale: 1.0,
        glow: 3.0,
      },
      {
        bone: 'forearm_l',
        up: [-0.99, -0.05, 0.06],
        front: [-0.08, 0.52, -0.85],
        pos: [-0.01, 0.18, -0.11],
        scale: 0.95,
        glow: 3.0,
      },
    ],
    upper: /^(mixamorig:)?(Spine|spine|chest|neck|head|(Left|Right)(Shoulder|Hand)|(upperarm|forearm|hand)_[lr])/,
    upperOnly: ['Cast'],
    walk: { clip: 'Walk', natural: 2.54, min: 0.65, max: 1.8 },
    moving: 0.8,
    speedEase: 8,
    attack: { hit: 0.75, lead: 0.1, fresh: 0.25, catchUp: 12, minRate: 0.35 },
    hit: { window: 0.15, hold: 0.65, gap: 1.2 },
    fade: { strike: 0.09, cast: 0.1, other: 0.16 },
    casts: {
      [HERO_ANIM.stomp]: { clip: 'Slam', start: 0.2, speed: 1.9 },
      [HERO_ANIM.bulwark]: { clip: 'Cast', start: 0.3, speed: 2.25 },
      [HERO_ANIM.unbowed]: { clip: 'Cast', start: 0.36, speed: 2 },
      [HERO_ANIM.awaken]: { clip: 'Slam', start: 0.1, speed: 0.7 },
    },
  },
  ghoul: {
    name: 'ghoul',
    restH: 1.6534534831386782,
    clips: ['Idle', 'Walk', 'Attack', 'Hit', 'Die'],
    pool: 8,
    perSc: 1.92,
    bodyGlow: 3.4,
    glowGain: 0,
    souls: true,
    props: [],
    upper: /^(mixamorig:)?(Spine|spine|chest|neck|head|(Left|Right)(Shoulder|Hand)|(upperarm|forearm|hand)_[lr])/,
    upperOnly: [],
    walk: { clip: 'Walk', natural: 2.22, min: 0.75, max: 2.4 },
    moving: 0.6,
    speedEase: 10,
    attack: { hit: 1.18, lead: 0.14, fresh: 0.25, catchUp: 12, minRate: 0.35 },
    hit: { window: 0.15, hold: 0.55, gap: 1.1 },
    fade: { strike: 0.08, cast: 0.1, other: 0.14 },
    casts: {},
  },
};
