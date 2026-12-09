// Launcher Play pane: live map preview with terrain legend, seed, quick presets, difficulty/trial, map options & tips.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { DIFFICULTIES } from '../data/game.ts';
import { LOBBY_DEFAULT_MAP, MAP_CHOICES, MAP_SIZES, type MapField, type MapSpec } from '../data/map.ts';
import { LOBBY } from '../data/view.ts';
import { Icon } from './icons/icon.tsx';
import { previewMap } from './map-preview.ts';
import { PresetStrip } from './rules-panel.tsx';
import { bestLabel } from './run-table.tsx';
import { bestRev, difficulty, mapChoice, pressed, setDifficulty, setMapChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { TrialPanel } from './trial-panel.tsx';

const FIELDS = Object.keys(MAP_CHOICES) as MapField[];
const SEED_MAX = 2 ** 31 - 1;

const MAP_FIELD_TIPS: Record<MapField, string> = {
  size: '地图边长（米）；超大 / 巨型地图提供更开阔的防线空间与更多野怪营地',
  spawn: '随机：避开中心与贴边；边角：靠角落背山面敌易守难攻；中央：经典四面受敌',
  trees: '决定全图森林覆盖率与营地周边可开采林地数量（实时刷新左侧地图预览）',
  water: '湖泊或海岸形成天然屏障，僵尸无法渡水；水域附近可压制火势蔓延',
  relief: '高地生成两级悬崖与坡道，高处远程单位获得额外射程与伤害加成',
  biome: '雪原附带积雪减速与寒霜地貌；温带地形视野开阔、推进顺畅',
  weather: '雨雾缩小夜间视野并抑制火势；降雪减缓双方移动速度',
  fog: '开启后需士兵、瞭望塔或火盆照亮未知区域；关闭则全图常亮',
};

const DIFF_TIPS: Record<number, string> = {
  0.6: '尸潮数量与休眠僵尸为标准 0.6 倍，适合轻松发育与熟悉机制',
  1: '经典平衡尸潮规模（1×），推荐常规战役体验',
  1.5: '尸潮规模提升至 1.5 倍，需要及时升级城防与驻军协同',
  2.2: '尸潮规模高达 2.2 倍，考验极限运营、防线布局与英雄清野',
};

const LEGEND_ITEMS = [
  { cls: 'sw-camp', label: '出生点' },
  { cls: 'sw-tree', label: '森林' },
  { cls: 'sw-open', label: '空地' },
  { cls: 'sw-water', label: '水域' },
  { cls: 'sw-high', label: '高地' },
] as const;

const pick = (patch: Partial<MapSpec>): void => setMapChoice({ ...mapChoice.value, ...patch });
const roll = (): void => pick({ seed: Math.floor(Math.random() * SEED_MAX) });
function typed(e: Event): void {
  const v = Math.trunc(Math.abs(Number((e.currentTarget as HTMLInputElement).value)));
  if (Number.isFinite(v)) pick({ seed: Math.min(v, SEED_MAX) });
}

function isDefaultMap(m: MapSpec): boolean {
  return FIELDS.every((f) => m[f] === LOBBY_DEFAULT_MAP[f]);
}

function Choice({ field }: { field: MapField }): JSX.Element {
  const c = MAP_CHOICES[field];
  const now = mapChoice.value[field];
  return (
    <fieldset class="pick" aria-label={c.label}>
      <legend class="has-tip" {...tipHandlers(tipOf(c.label, undefined, () => [MAP_FIELD_TIPS[field]]))}>
        {c.label}
      </legend>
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
      <div class="preview-legend">
        {LEGEND_ITEMS.map((item) => (
          <span key={item.cls} class="pleg">
            <i class={`sw ${item.cls}`} />
            {item.label}
          </span>
        ))}
      </div>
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
          {...tipHandlers(tipOf(`${d.name}难度`, undefined, () => [DIFF_TIPS[d.v] ?? `尸潮规模 ×${d.v}`]))}
          onClick={() => setDifficulty(d.v)}
        >
          <b>{d.name}</b>
          <small>尸潮 ×{d.v}</small>
        </button>
      ))}
    </fieldset>
  );
}

export function PlayPane({ onOpenRules }: { onOpenRules: () => void }): JSX.Element {
  const m = mapChoice.value;
  const resetMap = (): void => setMapChoice({ ...LOBBY_DEFAULT_MAP, seed: m.seed });
  return (
    <div class="play-pane">
      <div class="play-left">
        <Preview />
        <label class="seed">
          <span>种子</span>
          <input id="map-seed" type="number" min={0} max={SEED_MAX} value={m.seed} onChange={typed} />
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
            <small class="lcard-sub">悬停查看倍率说明</small>
          </header>
          <Difficulty />
          <TrialPanel />
        </section>

        <section class="lcard well">
          <header class="lcard-head">
            <Icon name="cc" />
            <h3>地图与地形</h3>
            <small class="lcard-sub">
              {MAP_SIZES[m.size]}×{MAP_SIZES[m.size]} 米
            </small>
            {!isDefaultMap(m) && (
              <button
                type="button"
                class="link-btn"
                id="b-map-reset"
                onClick={resetMap}
                {...tipHandlers(tipOf('恢复默认地图配置', undefined, () => ['重置为默认大地图（256 米）与随机出生点']))}
              >
                重置
              </button>
            )}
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
