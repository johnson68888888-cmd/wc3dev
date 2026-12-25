// A campaign map's marks on the preview: start bases, horde entries, hive, ally, weather and scale.
import type { ComponentChildren, JSX } from 'preact';
import { hordeFullOn } from '../ai/faction-state.ts';
import { FRONTS, type Front, frontAlly } from '../data/fronts.ts';
import { MAP_SIZES, type MapSpec } from '../data/map.ts';
import type { MapPreset } from '../data/map-presets.ts';
import { t } from '../i18n/t.ts';
import { Icon } from './icons/icon.tsx';
import { OptionRow } from './option-row.tsx';
import { difficulty, mapChoice, pressed, rulesChoice, setMapChoice } from './state.ts';

export function deployMap(p: MapPreset): void {
  setMapChoice({ ...p.map, spawn: 'center', start: 0, size: FRONTS[p.map.seed].size });
}
export function position(x: number, z: number): { left: string; top: string } {
  return { left: `${x}%`, top: `${z}%` };
}
function choose(start: number): void {
  setMapChoice({ ...mapChoice.value, start });
}
export function StartStrip({ front }: { front: Front }): JSX.Element {
  return (
    <OptionRow
      label={t`出生点`}
      tip={t`也可以直接点地图上的出生点`}
      attr="map"
      items={front.bases.map(([, , name], k) => ({
        key: `start:${k}`,
        name: `${'ABCD'[k]} ${name}`,
        on: k === mapChoice.value.start,
      }))}
      onPick={choose}
    />
  );
}
function AllyPin({ f, map }: { f: Front; map: MapSpec }): JSX.Element {
  const n = MAP_SIZES[map.size];
  const [x, z] = frontAlly(map, f);
  const [u, v] = f.bases[map.start ?? 0];
  const a = 50 + (100 * x) / n;
  const b = 50 + (100 * z) / n;
  const scale = Math.max(1, 13 / Math.hypot(a - u, b - v));
  const px = u + (a - u) * scale;
  const pz = v + (b - v) * scale;
  return (
    <>
      <svg class="front-roads" viewBox="0 0 100 100" aria-hidden="true">
        <line x1={a} y1={b} x2={px} y2={pz} />
        <circle cx={a} cy={b} r={1} />
      </svg>
      <span class="ally-flag" style={position(px, pz)}>
        {t`盟友`}
      </span>
    </>
  );
}
/** North, scale, and the picked weather and fog as a wash: on every preview, so each option shows at once. */
export function MapMarks({ map, children }: { map: MapSpec; children?: ComponentChildren }): JSX.Element {
  return (
    <div class="front-pins" data-weather={map.weather} data-fog={map.fog}>
      <span class="map-north">N</span>
      <span class="map-scale">{Math.round(MAP_SIZES[map.size] / 8)} m</span>
      {children}
    </div>
  );
}
export function FrontPins({ f }: { f: Front }): JSX.Element {
  const map = mapChoice.value;
  const full = hordeFullOn(rulesChoice.value, difficulty.value);
  return (
    <MapMarks map={map}>
      {f.bases.map(([x, z, name], k) => (
        <button
          key={name}
          type="button"
          data-base={k}
          class="front-pin"
          style={position(x, z)}
          aria-label={name}
          aria-pressed={pressed(k === map.start)}
          onClick={() => choose(k)}
        >
          <Icon name="cc" />
          <span>
            {'ABCD'[k]} {name}
          </span>
        </button>
      ))}
      {f.lanes.map(({ via }, k) => (
        <span key={via[0].join()} class="front-pin mouth" style={position(...via[0])}>
          <Icon name="zombie" />
          <span>{t`入口 ${k + 1}`}</span>
        </span>
      ))}
      {full && (
        <span class="front-pin lair" style={position(...f.hive)}>
          <Icon name="hive" />
          <span>{t`主巢`}</span>
        </span>
      )}
      {rulesChoice.value.allies && <AllyPin map={map} f={f} />}
    </MapMarks>
  );
}
