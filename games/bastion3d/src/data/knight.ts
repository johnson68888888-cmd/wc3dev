// Frost knight model (霜誓骑士, the `lichking` hero) from the mocap GLB: clips, sword socket, size, glow (view only).
import { HERO_ANIM } from '../anim-mode.ts';
import type { UnitKey } from './units.ts';

/** Units drawn as crowd figures: all but the frost knight, which is this model (knight-view.ts). */
export type CrowdKey = Exclude<UnitKey, 'lichking'>;

/** The GLB's clips, in the order the view keeps their times and weights. */
export const KNIGHT_CLIPS = ['Idle', 'Walk', 'WalkFast', 'Attack', 'Hit', 'Slam', 'Die', 'Snap'] as const;
export type KnightClip = (typeof KNIGHT_CLIPS)[number];

/** A cast pose: `clip` plays from `start` s at `speed` x, so its blade lands / fingers snap at the cast's release
 *  (data/view-units.ts HERO_VIEW.cast). Keyed by the crowd cast mode (anim-mode.ts HERO_ANIM). */
interface KnightCast {
  clip: KnightClip;
  start: number;
  speed: number;
}

/**
 * `perSc`: drawn height (m, bind pose) per unit of the unit's `sc` (2.82 m at the knight's 1.38).
 * `glow`: emissive strength of body and sword; `glowGain`: how much a cast's rune glow (hero-view.ts) brightens it.
 * `sword`: the greatsword on the `hand_r` bone: blade (+Y) and flat (+Z) axes in hand space, offset (m), scale.
 * `upper`: bones of the upper layer (spine up, left arm), so a Snap plays over walking legs and the dragged sword.
 * `walk`: the walk clip, the ground speed (m/s) it was keyed at and the playback rate range; `moving`: m/s above
 * which an upper-body cast keeps the legs walking; the measured speed eases in at `speedEase`/s.
 * `attack`: Attack clip time of the blow (`hit`, synced to the sim's shot), entered `lead` s before it right after a
 * shot or at `fresh` s otherwise; drift is pulled in at `catchUp`/s; attack rates under `minRate` s play at it.
 * `hit`: a flinch plays `hold` s when a blow lands within `window` s, at most once per `gap` s after the last.
 * `fade`: cross-fade times (s): strikes, casts and death, the rest.
 */
export const KNIGHT = {
  perSc: 2.04,
  glow: { body: 3.2, sword: 3.5 },
  glowGain: 0.25,
  sword: {
    blade: [-0.5, 0.52, -0.69],
    flat: [-0.85, -0.25, 0.45],
    pos: [0.01, 0.085, -0.025],
    scale: 1.06,
  },
  upper:
    /^(mixamorig)?(Spine|spine|chest|neck|head|HeadTop_End|Left(Shoulder|HandIndex\d)|upperarm_l|forearm_l|hand_l)\./,
  walk: { clip: 'WalkFast', natural: 3.71, min: 0.6, max: 1.5 },
  moving: 0.8,
  speedEase: 8,
  attack: { hit: 0.56, lead: 0.08, fresh: 0.2, catchUp: 12, minRate: 0.3 },
  hit: { window: 0.15, hold: 0.7, gap: 1.2 },
  fade: { strike: 0.09, cast: 0.1, other: 0.16 },
} as const satisfies {
  walk: { clip: KnightClip; natural: number; min: number; max: number };
  [k: string]: unknown;
};

/** Cast poses by crowd cast mode. */
export const KNIGHT_CASTS: Readonly<Record<number, KnightCast>> = {
  [HERO_ANIM.frostnova]: { clip: 'Slam', start: 0.38, speed: 2 },
  [HERO_ANIM.raiseghoul]: { clip: 'Snap', start: 0.32, speed: 1 },
  [HERO_ANIM.frostwyrm]: { clip: 'Snap', start: 0.24, speed: 1 },
};

/** Clips that move only the upper layer while the knight walks. */
export const KNIGHT_UPPER_ONLY: readonly KnightClip[] = ['Snap'];
