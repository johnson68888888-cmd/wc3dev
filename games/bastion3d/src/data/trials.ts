// Trials: harder games unlocked by winning, one level at a time. Balance changes go here.

/** Trial k (1 to max): zombie hp × (1 + hp × k), shards × (1 + shards × k), drops' item level + k up to lvCap.
 *  A win on at least `fromDiff` difficulty at the highest trial unlocked unlocks the next. */
import { t } from '../i18n/t.ts';

export const TRIALS = { max: 10, hp: 0.15, shards: 0.2, lvCap: 12, fromDiff: 1 } as const;

/** Rule changes a trial adds on top of the numbers: each holds from trial level `at` on (they stack). */
export const TRIAL_RULES = {
  /** night sight × mul */
  dark: { at: 1, text: t`夜晚视野再缩小 15%`, mul: 0.85 },
  /** runners from the first wave, their share + add */
  runners: { at: 3, text: t`疾尸从第一波就出现，且更多`, add: 0.1 },
  /** night elites × mul */
  elites: { at: 5, text: t`夜晚精英 ×1.5`, mul: 1.5 },
  /** seconds between waves × mul */
  rush: { at: 7, text: t`尸潮间隔缩短 20%`, mul: 0.8 },
  /** the boss's hp × mul */
  king: { at: 9, text: t`尸王生命 ×1.5`, mul: 1.5 },
} as const satisfies Record<string, { at: number; text: string } & Record<string, number | string>>;
export type TrialRule = keyof typeof TRIAL_RULES;
export const TRIAL_RULE_KEYS = Object.keys(TRIAL_RULES) as TrialRule[];
