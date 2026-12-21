// Wind forecast for the weather badge: scans the pure sim wind ahead for the next stronger band and the next gust
// peak. View only; reads no state, allocates nothing per call (shared result, read it before the next call).

import type { MapSpec } from '../data/map.ts';
import { t } from '../i18n/t.ts';
import { windOf } from '../weather/wind-sim.ts';
import { windBand, windBandName } from './weather-text.ts';

export const FORECAST = { step: 1, horizon: 60, flat: 0.02 } as const;

export interface WindForecast {
  /** Seconds until the wind first reaches a stronger band than now; -1 when none within the horizon. */
  bandIn: number;
  /** BANDS index of that stronger band (valid when bandIn >= 0). */
  band: number;
  /** Seconds until the next gust peak (local maximum of strength); -1 when none within the horizon. */
  peakIn: number;
  /** Next peak vs now: 1 stronger, -1 weaker, 0 about equal or no peak. */
  trend: -1 | 0 | 1;
}

const out: WindForecast = { bandIn: -1, band: 0, peakIn: -1, trend: 0 };

const trendOf = (d: number): -1 | 0 | 1 => (d > FORECAST.flat ? 1 : d < -FORECAST.flat ? -1 : 0);

export function windForecast(seed: number, weather: MapSpec['weather'], t: number): WindForecast {
  const now = windOf(seed, weather, t).amp;
  const nowBand = windBand(now);
  out.bandIn = -1;
  out.band = nowBand;
  out.peakIn = -1;
  out.trend = 0;
  let prev = now;
  let cur = windOf(seed, weather, t + FORECAST.step).amp;
  const n = Math.floor(FORECAST.horizon / FORECAST.step);
  for (let k = 1; k <= n; k++) {
    const next = windOf(seed, weather, t + (k + 1) * FORECAST.step).amp;
    if (out.bandIn < 0) {
      const b = windBand(cur);
      if (b > nowBand) {
        out.bandIn = k * FORECAST.step;
        out.band = b;
      }
    }
    if (out.peakIn < 0 && cur > prev && cur >= next) {
      out.peakIn = k * FORECAST.step;
      out.trend = trendOf(cur - now);
    }
    if (out.bandIn >= 0 && out.peakIn >= 0) break;
    prev = cur;
    cur = next;
  }
  return out;
}

/** Mark beside the wind arrow: ▲ the next gust peak is stronger than now, ▼ weaker. */
export const forecastMark = (f: WindForecast): string => (f.trend > 0 ? '▲' : f.trend < 0 ? '▼' : '');

/** Tip line of the forecast, e.g. `约 12 秒后：烈风`. */
export function forecastTipLine(f: WindForecast): string {
  if (f.bandIn >= 0) return t`${f.bandIn} 秒后：${windBandName(f.band)}`;
  if (f.peakIn >= 0) return t`${f.peakIn} 秒后阵风达峰（${f.trend > 0 ? t`更强` : f.trend < 0 ? t`更弱` : t`相近`}）`;
  return t`未来一分钟风力平稳`;
}
