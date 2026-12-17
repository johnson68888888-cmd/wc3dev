// Launcher Play pane: live map preview with terrain legend, seed, quick presets, difficulty/trial, map options & tips.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { DIFFICULTIES, HELL, WAVE_DEF } from '../data/game.ts';
import { LOBBY_DEFAULT_MAP, MAP_CHOICES, MAP_SIZES, type MapField, type MapSpec } from '../data/map.ts';
import { mapInk } from '../data/map-ink.ts';
import { findMapPreset, MAP_PRESETS, type MapPreset } from '../data/map-presets.ts';
import { LOBBY } from '../data/view.ts';
import { Icon } from './icons/icon.tsx';
import { getCachedPreview, paintMapPreview, previewMap } from './map-preview.ts';
import { PresetStrip } from './rules-panel.tsx';
import { difficulty, mapChoice, pressed, setDifficulty, setMapChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { TrialPanel } from './trial-panel.tsx';

const FIELDS = Object.keys(MAP_CHOICES) as MapField[];
const SEED_MAX = 2 ** 31 - 1;

const MAP_FIELD_TIPS: Record<MapField, string> = {
  size: '地图边长（米）；超大 / 巨型地图提供更开阔的防线空间与更多野怪营地',
  spawn: '开局自选：进图全视野亲自选址建基地（支持高地建城）；随机：避开中心与贴边；边角：易守难攻；中央：四面受敌',
  trees: '决定全图森林覆盖率与营地周边可开采林地数量（实时刷新左侧地图预览）',
  water: '海岸大幅收窄不再浪费空间；湖泊/海边阻挡僵尸，且水边 3 米内可建高产「渔港码头」（升 3 级解锁岸防重炮）',
  relief:
    '结构化 RTS 高地：环谷高地（四象限宽敞基地台地+中央谷地）、中央孤城（双层大主城+四向坡道）、峡谷山脊（双翼阶梯卡大关口）；高处远程 +30% 射程与 +25% 伤害',
  biome: '雪原地表覆霜，夜里未燃烧的僵尸走得更慢',
  weather: '雨雾缩小视野，雨雪抑制火势、拖慢尸群。积雪只减慢未燃烧的僵尸',
  fog: '开启后需士兵、瞭望塔或火盆照亮未知区域；关闭则全图常亮',
};

const DIFF_TIPS: Record<number, string> = {
  0.6: '尸潮数量与休眠僵尸为标准 0.6 倍，适合轻松发育与熟悉机制',
  1: '经典平衡尸潮规模（1×），推荐常规战役体验',
  1.5: '尸潮规模提升至 1.5 倍，需要及时升级城防与驻军协同',
  2.2: '尸潮规模高达 2.2 倍，考验极限运营、防线布局与英雄清野',
  [HELL.v]: `第 2 波起，每波增加基础生命的 ${Math.round(WAVE_DEF.hellHpPerWave * 100)}%。两位首领都要击败。`,
};

const LEGEND_ITEMS = [
  { key: 'camp', label: '出生点' },
  { key: 'tree', label: '森林' },
  { key: 'open', label: '空地' },
  { key: 'water', label: '水域' },
  { key: 'cliff', label: '高地' },
  { key: 'road', label: '道路' },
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

function Preview(): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const m = mapChoice.value;
  const ink = mapInk(m.biome);
  useEffect(() => {
    const freePick = m.spawn === 'pick';
    const hit = getCachedPreview(m);
    if (hit) {
      paintMapPreview(ref.current, hit.img, freePick ? -1 : hit.cx, freePick ? -1 : hit.cz);
      return;
    }
    if (ref.current) delete ref.current.dataset.n;
    const t = setTimeout(
      () => previewMap(m, (img, cx, cz) => paintMapPreview(ref.current, img, freePick ? -1 : cx, freePick ? -1 : cz)),
      LOBBY.previewWait,
    );
    return () => clearTimeout(t);
  }, [m]);
  return (
    <div class="preview-wrap well">
      <canvas ref={ref} id="map-preview" class="preview" aria-label="地图预览" />
      <div class="preview-legend">
        {LEGEND_ITEMS.map(
          ({ key, label }) =>
            (m.spawn !== 'pick' || (key !== 'camp' && key !== 'road')) && (
              <span key={key} class="pleg">
                <i
                  class="sw"
                  style={{ backgroundColor: key === 'camp' ? 'var(--ember)' : `rgb(${ink[key].join(' ')})` }}
                />
                {label}
              </span>
            ),
        )}
      </div>
    </div>
  );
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

function presetTipLines(p: MapPreset): string[] {
  const m = p.map;
  const sz = MAP_SIZES[m.size];
  const relief = MAP_CHOICES.relief.options[m.relief];
  const water = MAP_CHOICES.water.options[m.water];
  const trees = MAP_CHOICES.trees.options[m.trees];
  return [
    p.desc,
    `${sz}×${sz} 米 · ${relief} · 水域：${water} · 森林：${trees}`,
    ...p.layer.features.map((f) => `· ${f}`),
  ];
}

function MapPresetGrid({ active }: { active: MapPreset | undefined }): JSX.Element {
  return (
    <section class="lcard well">
      <header class="lcard-head">
        <Icon name="tower" />
        <h3>精选战役地图</h3>
        <small class="lcard-sub">{active ? `已选：${active.name}` : '自定义地形参数'}</small>
      </header>
      <fieldset class="preset-grid" aria-label="精选默认地图">
        {MAP_PRESETS.map((p) => (
          <button
            type="button"
            class="bev mp-btn"
            key={p.id}
            data-preset={p.id}
            aria-pressed={pressed(active?.id === p.id)}
            {...tipHandlers(tipOf(`${p.name} · ${p.tag}`, undefined, () => presetTipLines(p)))}
            onClick={() => setMapChoice({ ...p.map })}
          >
            <b>{p.name}</b>
            <small>{p.tag}</small>
          </button>
        ))}
      </fieldset>
    </section>
  );
}

export function PlayPane({ onOpenRules }: { onOpenRules: () => void }): JSX.Element {
  const m = mapChoice.value;
  const activePreset = findMapPreset(m);
  const resetMap = (): void => setMapChoice({ ...LOBBY_DEFAULT_MAP });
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
        <div class="quick-presets well">
          <div class="qp-head">
            <span>规则预设</span>
            <button type="button" class="link-btn" onClick={onOpenRules}>
              自定义 →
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
            {difficulty.value === HELL.v && (
              <small class="lcard-sub">
                第 {HELL.kingWave} 波尸王 · 第 {HELL.waves} 波哀恸天父
              </small>
            )}
          </header>
          <Difficulty />
          <TrialPanel />
        </section>

        <MapPresetGrid active={activePreset} />

        <section class="lcard well">
          <header class="lcard-head">
            <Icon name="cc" />
            <h3>地形与气候</h3>
            <small class="lcard-sub">
              {MAP_SIZES[m.size]}×{MAP_SIZES[m.size]} 米
            </small>
            {!isDefaultMap(m) && (
              <button
                type="button"
                class="link-btn"
                id="b-map-reset"
                onClick={resetMap}
                {...tipHandlers(
                  tipOf('恢复默认地图配置', undefined, () => [
                    '重置为默认「环谷要塞」（256 米环谷高地、湖泊与开局自选）',
                  ]),
                )}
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
