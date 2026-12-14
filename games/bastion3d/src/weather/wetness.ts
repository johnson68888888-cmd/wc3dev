// Wetness: G.wet follows the weather (rises in rain / snow, dries otherwise); building-fire.ts and smoke.ts read it.
import { SNOW_RULE, WET_RATE } from '../data/wetness.ts';
import { G } from '../sim/game-state.ts';

/**
 * Per step: moves G.wet toward wet or dry by the weather's rate, and G.snow up in snow weather or down otherwise, both
 * kept within 0..1.
 */
export function wetStep(dt: number): void {
  G.wet = Math.min(1, Math.max(0, G.wet + WET_RATE[G.map.weather] * dt));
  const d = G.map.weather === 'snow' ? SNOW_RULE.rise : -SNOW_RULE.melt;
  G.snow = Math.min(1, Math.max(0, G.snow + d * dt));
}
