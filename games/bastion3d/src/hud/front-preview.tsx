// Real terrain thumbnails, launch pins and the same reserved approach lines used by the simulation.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { hordeFullOn } from '../ai/faction-state.ts';
import { FRONTS, type Front, frontAlly } from '../data/fronts.ts';
import { MAP_SIZES, type MapSpec } from '../data/map.ts';
import { MAP_PRESETS, type MapPreset } from '../data/map-presets.ts';
import { t } from '../i18n/t.ts';
import type { PreviewMap } from '../world/preview-worker.ts';
import PreviewWorker from '../world/preview-worker.ts?worker&inline';
import { terrainImage } from '../world/terrain-image.ts';
import { Icon } from './icons/icon.tsx';
import { difficulty, mapChoice, pressed, rulesChoice, setMapChoice } from './state.ts';

export function deployMap(p: MapPreset): void {
  setMapChoice({ ...p.map, spawn: 'center', start: 0, size: FRONTS[p.map.seed].size });
}
const gallery = [4219, 10452, 6188, 2026, 3108, 5502, 7304, 8041, 9127, 11808].flatMap((seed) =>
  MAP_PRESETS.filter((p) => p.map.seed === seed),
);
function CardPins({ f }: { f: Front }): JSX.Element {
  const full = hordeFullOn(rulesChoice.value, difficulty.value);
  return (
    <div class="front-pins card-pins" aria-hidden="true">
      {f.bases.map(([x, y, name]) => (
        <span key={name} class="front-pin" style={position(x, y)}>
          <Icon name="cc" />
        </span>
      ))}
      {f.lanes.map(({ via }) => (
        <span key={via[0].join()} class="front-pin mouth" style={position(...via[0])}>
          <Icon name="zombie" />
        </span>
      ))}
      {full && (
        <span class="front-pin lair" style={position(...f.hive)}>
          <Icon name="hive" />
        </span>
      )}
    </div>
  );
}
const tiles = new Map<number, ImageData>();
export function BattleGallery(): JSX.Element {
  const ref = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    const worker = new PreviewWorker();
    const canvases = ref.current?.querySelectorAll('canvas');
    function fill(id: number): void {
      const p = gallery[id];
      if (!p) {
        if (ref.current) ref.current.dataset.ready = '1';
        worker.terminate();
        return;
      }
      const img = tiles.get(id);
      if (img) {
        canvases?.[id].getContext('2d')?.putImageData(img, 0, 0);
        fill(id + 1);
        return;
      }
      const map: MapSpec = { ...p.map, size: 'large', spawn: 'center', start: 0 };
      worker.onmessage = (e: MessageEvent<PreviewMap>) => {
        const v = e.data;
        tiles.set(id, v.art ?? terrainImage(v.block, v.level, v.n, map, v.campX, v.campZ));
        fill(id);
      };
      worker.postMessage({ id, map, small: true });
    }
    fill(0);
    return () => worker.terminate();
  }, []);
  return (
    <fieldset ref={ref} class="battle-gallery" aria-label={t`战役地图`}>
      {gallery.map((p) => (
        <button
          type="button"
          class="bev"
          key={p.id}
          data-preset={p.id}
          aria-pressed={pressed(mapChoice.value.start !== undefined && mapChoice.value.seed === p.map.seed)}
          title={FRONTS[p.map.seed].desc}
          onClick={() => deployMap(p)}
        >
          <canvas width={360} height={360} />
          <CardPins f={FRONTS[p.map.seed]} />
          <b>{p.name}</b>
          {FRONTS[p.map.seed].size === 'vast' && <small>{t`全中立`}</small>}
        </button>
      ))}
    </fieldset>
  );
}
function position(x: number, z: number): { left: string; top: string } {
  return { left: `${x}%`, top: `${z}%` };
}
function choose(start: number): void {
  setMapChoice({ ...mapChoice.value, start });
}
export function StartStrip({ front }: { front: Front }): JSX.Element {
  return (
    <fieldset class="start-strip" aria-label={t`出生点`}>
      {front.bases.map(([, , name], k) => (
        <button
          class="bev"
          type="button"
          key={name}
          aria-pressed={pressed(k === mapChoice.value.start)}
          onClick={() => choose(k)}
        >
          {'ABCD'[k]} {name}
        </button>
      ))}
    </fieldset>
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
export function FrontPins({ f }: { f: Front }): JSX.Element {
  const map = mapChoice.value;
  const full = hordeFullOn(rulesChoice.value, difficulty.value);
  return (
    <div class="front-pins" data-weather={map.weather} data-fog={map.fog}>
      <span class="map-north">N</span>
      <span class="map-scale">{Math.round(MAP_SIZES[map.size] / 8)} m</span>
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
    </div>
  );
}
