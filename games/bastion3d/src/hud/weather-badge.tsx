// Top-bar weather badge: weather glyph and name, wind arrow with strength, 寒冷 mark while cold.
import type { JSX } from 'preact';
import { t } from '../i18n/t.ts';
import { CAM } from '../render/camera.ts';
import { G } from '../sim/game-state.ts';
import { isCold } from '../weather/warmth.ts';
import { windAt } from '../weather/wind-sim.ts';
import { tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import {
  coldTipLines,
  WEATHER_GLYPH,
  WEATHER_NAME,
  weatherTipLines,
  windArrowDeg,
  windName,
  windTipLines,
} from './weather-text.ts';
import { forecastMark, forecastTipLine, windForecast } from './wind-forecast.ts';

export function WeatherBadge(): JSX.Element {
  tick.value;
  const w = G.map.weather;
  const wind = windAt(G.time);
  const { dir, amp } = wind;
  const fc = windForecast(G.map.seed, G.map.weather, G.time);
  return (
    <div class="weather" id="c-weather">
      <span class="wx" {...tipHandlers(tipOf(WEATHER_NAME[w], undefined, () => weatherTipLines(w)))}>
        {WEATHER_GLYPH[w]} <span class="wx-name">{WEATHER_NAME[w]}</span>
      </span>
      <span
        class="wx"
        {...tipHandlers(
          tipOf(t`风`, undefined, () => [
            ...windTipLines(windAt(G.time).amp),
            forecastTipLine(windForecast(G.map.seed, G.map.weather, G.time)),
          ]),
        )}
      >
        <i class="wind-arrow" style={{ rotate: `${windArrowDeg(dir, CAM.yaw)}deg`, opacity: 0.35 + 0.65 * amp }}>
          ➤
        </i>
        <span class="wx-name">{windName(amp)}</span>
        {forecastMark(fc)}
      </span>
      {isCold() && (
        <span class="wx cold" {...tipHandlers(tipOf(t`寒冷`, undefined, coldTipLines))}>
          {t`寒冷`}
        </span>
      )}
    </div>
  );
}
