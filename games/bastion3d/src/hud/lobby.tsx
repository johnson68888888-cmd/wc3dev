// Launcher Play pane: live map preview with dynamic CC spawn dot, seed, quick presets, difficulty/trial, map options.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { DIFFICULTIES } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES, type MapField, type MapSpec } from '../data/map.ts';
import { LOBBY } from '../data/view.ts';
import { Icon } from './icons/icon.tsx';
import { previewMap } from './map-preview.ts';
import { PresetStrip } from './rules-panel.tsx';
import { bestLabel } from './run-table.tsx';
import { bestRev, difficulty, mapChoice, pressed } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { TrialPanel } from './trial-panel.tsx';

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
      <div class="seg">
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
      </div>
    </fieldset>
  );
}

function paint(cv: HTMLCanvasElement | null, img: ImageData, campX: number, campZ: number): void {
  if (!cv) return;
  cv.width = cv.height = img.width;
  const c = cv.getContext('2d') as CanvasRenderingContext2D;
  c.putImageData(img, 0, 0);
  const r = Math.max(3, LOBBY.campDot * img.width);
  const cs = getComputedStyle(cv);
  c.strokeStyle = 'rgba(0,0,0,0.85)';
  c.lineWidth = Math.max(2, img.width * 0.012);
  c.strokeRect(campX - r - 1, campZ - r - 1, (r + 1) * 2, (r + 1) * 2);
  c.fillStyle = cs.getPropertyValue('--ember');
  c.fillRect(campX - r, campZ - r, r * 2, r * 2);
  cv.dataset.n = String(img.width);
}

let cached: { key: string; img: ImageData; cx: number; cz: number } | null = null;

function Preview(): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const m = mapChoice.value;
  useEffect(() => {
    const key = JSON.stringify(m);
    if (cached && cached.key === key) {
      paint(ref.current, cached.img, cached.cx, cached.cz);
      return;
    }
    if (ref.current) delete ref.current.dataset.n;
    const t = setTimeout(
      () =>
        previewMap(m, (img, cx, cz) => {
          cached = { key, img, cx, cz };
          paint(ref.current, img, cx, cz);
        }),
      LOBBY.previewWait,
    );
    return () => clearTimeout(t);
  }, [m]);
  return (
    <div class="preview-wrap well">
      <canvas ref={ref} id="map-preview" class="preview" aria-label="地图预览" />
      <span class="preview-cap">
        <i class="dot" />
        橙点为指挥中心出生位置
      </span>
    </div>
  );
}

function BestRun(): JSX.Element | null {
  const label = bestRev.value >= 0 ? bestLabel(mapChoice.value, difficulty.value) : null;
  return label ? <div id="map-best">{label}</div> : null;
}

function Difficulty(): JSX.Element {
  return (
    <fieldset class="diff" aria-label="难度">
      {DIFFICULTIES.map((d) => (
        <button
          type="button"
          class="bev"
          key={d.v}
          data-diff={d.v}
          aria-pressed={pressed(difficulty.value === d.v)}
          onClick={() => {
            difficulty.value = d.v;
          }}
        >
          <b>{d.name}</b>
          <small>尸潮 ×{d.v}</small>
        </button>
      ))}
    </fieldset>
  );
}

export function PlayPane({ onOpenRules }: { onOpenRules: () => void }): JSX.Element {
  return (
    <div class="play-pane">
      <div class="play-left">
        <Preview />
        <label class="seed">
          <span>种子</span>
          <input id="map-seed" type="number" min={0} max={SEED_MAX} value={mapChoice.value.seed} onChange={typed} />
          <button type="button" class="bev" id="b-roll" onClick={roll} {...tipHandlers(tipOf('随机地图种子'))}>
            随机
          </button>
        </label>
        <BestRun />
        <div class="quick-presets well">
          <div class="qp-head">
            <span>快速规则预设</span>
            <button type="button" class="link-btn" onClick={onOpenRules}>
              自定义全部规则 →
            </button>
          </div>
          <PresetStrip compact />
        </div>
      </div>

      <div class="play-right">
        <section class="lcard well">
          <header class="lcard-head">
            <Icon name="zombie" />
            <h3>难度与试炼</h3>
          </header>
          <Difficulty />
          <TrialPanel />
        </section>

        <section class="lcard well">
          <header class="lcard-head">
            <Icon name="cc" />
            <h3>地图与地形</h3>
            <small class="lcard-sub">
              {MAP_SIZES[mapChoice.value.size]}×{MAP_SIZES[mapChoice.value.size]} 米
            </small>
          </header>
          <div class="picks">
            {FIELDS.map((f) => (
              <Choice key={f} field={f} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
