// Kill streak frenzy tiers: rapid consecutive kills empower the entire army with escalating damage bonuses.
import { t } from '../i18n/t.ts';

export interface StreakTier {
  kills: number;
  name: string;
  /** global army damage bonus (e.g. 0.05 = +5%) */
  dmgMul: number;
}

/** Seconds after a kill before the streak timer expires and resets to 0. */
export const STREAK_WINDOW = 4.5;

/** Minimum consecutive kills before the HUD displays the streak counter. */
export const STREAK_SHOW = 5;

export const STREAK_TIERS = [
  { kills: 15, name: t`杀戮连斩`, dmgMul: 0.05 },
  { kills: 40, name: t`血流成河`, dmgMul: 0.1 },
  { kills: 80, name: t`势不可挡`, dmgMul: 0.15 },
  { kills: 150, name: t`超神降世`, dmgMul: 0.2 },
] as const satisfies readonly StreakTier[];
