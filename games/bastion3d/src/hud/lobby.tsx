// Lobby map settings in the start menu: seed (typed or rolled), size, water, relief, biome, weather and a preview
// of the layout (drawn by the preview worker; the game map is only built on start).
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { MAP_CHOICES, MAP_SIZES, type MapField, type MapSpec } from '../data/map.ts';
import { LOBBY } from '../data/view.ts';
import { previewMap } from './map-preview.ts';
import { bestLabel } from './run-table.tsx';
import { bestRev, difficulty, mapChoice, pressed } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const FIELDS = Object.keys(MAP_CHOICES) as MapField[];
const SEED_MAX = 2 ** 31 - 1;

const pick = (patch: Partial<MapSpec>): void => {
  mapChoice.value = { ...mapChoice.value, ...patch };
};
const roll = (): void => pick({ seed: Math.floor(Math.random() * SEED_MAX) });
function typed(e: Event): void {
  const v = Math.trunc(Math.abs(Number((e.currentTarget as HTMLInputElement).value)));
  if (Number.isFinite(v)) pick({ seed: Math.min(v, SEED_MAX) });
}

function Choice({ field }: { field: MapField }): JSX.Element {
  const c = MAP_CHOICES[field];
  const now = mapChoice.value[field];
  return (
    <fieldset class="pick" aria-label={c.label}>
      <legend>{c.label}</legend>
      {Object.entries(c.options).map(([v, name]) => (
        <button
          type="button"
          class="bev"
          key={v}
          data-map={`${field}:${v}`}
          aria-pressed={pressed(now === v)}
          onClick={() => pick({ [field]: v })}
        >
          {name}
          {field === 'size' && <small>{MAP_SIZES[v as keyof typeof MAP_SIZES]}</small>}
        </button>
      ))}
    </fieldset>
  );
}

function paint(cv: HTMLCanvasElement | null, img: ImageData): void {
  if (!cv) return;
  cv.width = cv.height = img.width;
  const c = cv.getContext('2d') as CanvasRenderingContext2D;
  c.putImageData(img, 0, 0);
  const r = LOBBY.campDot * img.width;
  c.fillStyle = getComputedStyle(cv).getPropertyValue('--ember');
  c.fillRect(img.width / 2 - r, img.width / 2 - r, r * 2, r * 2);
  cv.dataset.n = String(img.width);
}

function Preview(): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const m = mapChoice.value;
  useEffect(() => {
    if (ref.current) delete ref.current.dataset.n;
    const t = setTimeout(() => previewMap(m, (img) => paint(ref.current, img)), LOBBY.previewWait);
    return () => clearTimeout(t);
  }, [m]);
  return <canvas ref={ref} id="map-preview" class="preview" aria-label="地图预览" />;
}

function BestRun(): JSX.Element | null {
  // reading bestRev subscribes the lobby to newly stored bests
  const label = bestRev.value >= 0 ? bestLabel(mapChoice.value, difficulty.value) : null;
  return label ? <div id="map-best">{label}</div> : null;
}

export function MapPicker(): JSX.Element {
  return (
    <section class="lobby" aria-label="地图">
      <div class="map-side">
        <Preview />
        <BestRun />
      </div>
      <div class="picks">
        <label class="seed">
          <span>种子</span>
          <input id="map-seed" type="number" min={0} max={SEED_MAX} value={mapChoice.value.seed} onChange={typed} />
          <button type="button" class="bev" id="b-roll" onClick={roll} {...tipHandlers(tipOf('随机种子'))}>
            随机
          </button>
        </label>
        {FIELDS.map((f) => (
          <Choice key={f} field={f} />
        ))}
      </div>
    </section>
  );
}
