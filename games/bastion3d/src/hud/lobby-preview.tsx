// Launcher map preview: the picked map's terrain with its marks, or a custom map's with a legend.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { battleFront } from '../data/fronts.ts';
import { MAP_CHOICES, MAP_SIZES, type MapSpec } from '../data/map.ts';
import { mapInk } from '../data/map-ink.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { LOBBY } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { FrontPins, MapMarks } from './front-preview.tsx';
import { getCachedPreview, paintMapPreview, previewMap } from './map-preview.ts';
import { mapChoice } from './state.ts';

const LEGEND_ITEMS = [
  { key: 'camp', label: t`出生点` },
  { key: 'tree', label: t`森林` },
  { key: 'open', label: t`空地` },
  { key: 'water', label: t`水域` },
  { key: 'cliff', label: t`高地` },
  { key: 'road', label: t`道路` },
] as const;

function Legend({ m }: { m: MapSpec }): JSX.Element {
  const ink = mapInk(m.biome);
  const free = m.spawn === 'pick';
  return (
    <div class="preview-legend">
      {LEGEND_ITEMS.filter(({ key }) => !free || (key !== 'camp' && key !== 'road')).map(({ key, label }) => (
        <span key={key} class="pleg">
          <i class="sw" style={{ backgroundColor: key === 'camp' ? 'var(--ember)' : `rgb(${ink[key].join(' ')})` }} />
          {label}
        </span>
      ))}
    </div>
  );
}

/** Draws `m` on the canvas: at once when it is the cached one, else as soon as the worker has laid it out. */
function usePreview(m: MapSpec) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    const freePick = m.start !== undefined || m.spawn === 'pick';
    const draw = (img: ImageData, x: number, z: number) =>
      paintMapPreview(ref.current, img, freePick ? -1 : x, freePick ? -1 : z, MAP_SIZES[m.size]);
    const hit = getCachedPreview(m);
    if (hit) return draw(hit.img, hit.cx, hit.cz);
    if (ref.current) delete ref.current.dataset.n;
    const wait = setTimeout(() => previewMap(m, draw), LOBBY.previewWait);
    return () => clearTimeout(wait);
  }, [m]);
  return ref;
}

export function Preview(): JSX.Element {
  const m = mapChoice.value;
  const f = battleFront(m);
  const ref = usePreview(m);
  const n = MAP_SIZES[m.size];
  return (
    <section class="battle-preview">
      <header class="lcard-head">
        <h3>{(f && findMapPreset(m)?.name) ?? t`自定义地图`}</h3>
        <small>{m.size === 'vast' ? t`全中立` : (f?.tag ?? MAP_CHOICES.relief.options[m.relief])}</small>
        <small class="lcard-sub">{t`${n} × ${n} 米`}</small>
      </header>
      <div class="map-board">
        <canvas ref={ref} id="map-preview" class="preview" aria-label={t`地图预览`} />
        {f ? <FrontPins f={f} /> : <MapMarks map={m} />}
      </div>
      {!f && <Legend m={m} />}
    </section>
  );
}
