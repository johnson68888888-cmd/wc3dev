// Trials: harder games unlocked by winning, one level at a time. Balance changes go here.

/** Trial k (1 to max): zombie hp × (1 + hp × k), shards × (1 + shards × k), drops' item level + k up to lvCap.
 *  A win on at least `fromDiff` difficulty at the highest trial unlocked unlocks the next. */
import { t } from '../i18n/t.ts';

export const TRIALS = { max: 10, hp: 0.15, shards: 0.2, lvCap: 12, fromDiff: 1 } as const;

const cut = (left: number): string => `${Math.round((1 - left) * 100)}%`;
const DARK = 0.85;
const ELITES = 1.5;
const RUSH = 0.8;
const KING = 1.5;
/** Rule changes a trial adds on top of the numbers: each holds from trial level `at` on (they stack). */
export const TRIAL_RULES = {
  /** night sight × mul */
  dark: {
    at: 1,
    mul: DARK,
    text: t`夜晚视野再缩小 ${cut(DARK)}`,
  },
  /** runners from the first wave, their share + add */
  runners: { at: 3, add: 0.1, text: t`疾尸从第一波就出现，且更多` },
  /** night elites × mul */
  elites: {
    at: 5,
    mul: ELITES,
    text: t`夜晚精英 ×${ELITES}`,
  },
  /** seconds between waves × mul */
  rush: {
    at: 7,
    mul: RUSH,
    text: t`尸潮间隔缩短 ${cut(RUSH)}`,
  },
  /** the boss's hp × mul */
  king: {
    at: 9,
    mul: KING,
    text: t`尸王生命 ×${KING}`,
  },
} as const satisfies Record<string, { at: number; text: string } & Record<string, number | string>>;
export type TrialRule = keyof typeof TRIAL_RULES;
export const TRIAL_RULE_KEYS = Object.keys(TRIAL_RULES) as TrialRule[];
