// The map strip of the play page: every campaign map as a real terrain thumbnail, then the custom map.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { hordeFullOn } from '../ai/faction-state.ts';
import { PREFS } from '../app/prefs.ts';
import { FRONTS, type Front } from '../data/fronts.ts';
import type { MapSpec } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { t } from '../i18n/t.ts';
import type { PreviewMap } from '../world/preview-worker.ts';
import PreviewWorker from '../world/preview-worker.ts?worker&inline';
import { terrainImage } from '../world/terrain-image.ts';
import { deployMap, position } from './front-preview.tsx';
import { Icon } from './icons/icon.tsx';
import { difficulty, mapChoice, pressed, rulesChoice, setMapChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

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
  const custom = mapChoice.value.start === undefined;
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
          {...tipHandlers(tipOf(p.name, undefined, () => [FRONTS[p.map.seed].desc]))}
          onClick={() => deployMap(p)}
        >
          <canvas width={360} height={360} />
          <CardPins f={FRONTS[p.map.seed]} />
          <b>{p.name}</b>
          {FRONTS[p.map.seed].size === 'vast' && <small>{t`全中立`}</small>}
        </button>
      ))}
      <button
        type="button"
        class="bev"
        id="b-custom"
        aria-pressed={pressed(custom)}
        {...tipHandlers(tipOf(t`自定义地图`, undefined, () => [t`用种子和选项生成一张新地图，记住上次的设置`]))}
        onClick={() => {
          if (!custom) setMapChoice(PREFS.lobbyCustom);
        }}
      >
        <Icon name="build" />
        <b>{t`自定义`}</b>
      </button>
    </fieldset>
  );
}
