// Launcher Play pane: live map preview with terrain legend, seed, quick presets, difficulty/trial, map options & tips.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { battleFront } from '../data/fronts.ts';
import { DIFFICULTIES, HELL, WAVE_DEF } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES, type MapField, type MapSpec } from '../data/map.ts';
import { mapInk } from '../data/map-ink.ts';
import { LOBBY } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { FrontPins, StartStrip } from './front-preview.tsx';
import { getCachedPreview, paintMapPreview, previewMap } from './map-preview.ts';
import { difficulty, mapChoice, pressed, setDifficulty, setMapChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const MAP_FIELD_TIPS: Record<MapField, string> = {
  size: t`地图边长（米）；超大 / 巨型地图提供更开阔的防线空间与更多野怪营地`,
  spawn: t`开局自选：进图全视野亲自选址建基地（支持高地建城）；随机：避开中心与贴边；边角：易守难攻；中央：四面受敌`,
  trees: t`决定全图森林覆盖率与营地周边可开采林地数量（实时刷新左侧地图预览）`,
  water: t`海岸大幅收窄不再浪费空间；湖泊/海边阻挡僵尸，且水边 3 米内可建高产「渔港码头」（升 3 级解锁岸防重炮）`,
  relief: t`结构化 RTS 高地：环谷高地（四象限宽敞基地台地+中央谷地）、中央孤城（双层大主城+四向坡道）、峡谷山脊（双翼阶梯卡大关口）；高处远程 +30% 射程与 +25% 伤害`,
  biome: t`雪原地表覆霜，夜里未燃烧的僵尸走得更慢`,
  weather: t`雨雾缩小视野，雨雪抑制火势、拖慢尸群。积雪只减慢未燃烧的僵尸`,
  fog: t`开启后需士兵、瞭望塔或火盆照亮未知区域；关闭则全图常亮`,
};

const DIFF_TIPS: Record<number, string> = {
  0.6: t`尸潮数量与休眠僵尸为标准 0.6 倍，适合轻松发育与熟悉机制`,
  1: t`经典平衡尸潮规模（1×），推荐常规战役体验`,
  1.5: t`尸潮规模提升至 1.5 倍，需要及时升级城防与驻军协同`,
  2.2: t`尸潮规模高达 2.2 倍，考验极限运营、防线布局与英雄清野`,
  [HELL.v]: t`第 2 波起，每波增加基础生命的 ${Math.round(WAVE_DEF.hellHpPerWave * 100)}%。两位首领都要击败。`,
};

const LEGEND_ITEMS = [
  { key: 'camp', label: t`出生点` },
  { key: 'tree', label: t`森林` },
  { key: 'open', label: t`空地` },
  { key: 'water', label: t`水域` },
  { key: 'cliff', label: t`高地` },
  { key: 'road', label: t`道路` },
] as const;

const pick = (patch: Partial<MapSpec>): void => setMapChoice({ ...mapChoice.value, ...patch });
export function Choice({ field }: { field: MapField }): JSX.Element {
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
            {field === 'size' ? MAP_SIZES[v as keyof typeof MAP_SIZES] : name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Preview(): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const m = mapChoice.value;
  const ink = mapInk(m.biome);
  const f = battleFront(m);
  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    const freePick = m.start !== undefined || m.spawn === 'pick';
    const hit = getCachedPreview(m);
    if (hit) {
      paintMapPreview(ref.current, hit.img, freePick ? -1 : hit.cx, freePick ? -1 : hit.cz, MAP_SIZES[m.size]);
      return;
    }
    if (ref.current) delete ref.current.dataset.n;
    const t = setTimeout(
      () =>
        previewMap(m, (img, cx, cz) =>
          paintMapPreview(ref.current, img, freePick ? -1 : cx, freePick ? -1 : cz, MAP_SIZES[m.size]),
        ),
      LOBBY.previewWait,
    );
    return () => clearTimeout(t);
  }, [m]);
  return (
    <div class="preview-wrap well">
      <div class="map-board">
        <canvas ref={ref} id="map-preview" class="preview" aria-label={t`地图预览`} />
        {f && <FrontPins f={f} />}
      </div>
      {f ? (
        <StartStrip front={f} />
      ) : (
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
      )}
    </div>
  );
}

export function Difficulty(): JSX.Element {
  return (
    <fieldset class="diff" aria-label={t`难度`}>
      {DIFFICULTIES.map((d) => (
        <button
          type="button"
          class="bev"
          key={d.v}
          data-diff={d.v}
          aria-pressed={pressed(difficulty.value === d.v)}
          {...tipHandlers(tipOf(t`${d.name}难度`, undefined, () => [DIFF_TIPS[d.v] ?? t`尸潮规模 ×${d.v}`]))}
          onClick={() => setDifficulty(d.v)}
        >
          <b>{d.name}</b>
          <small>{t`尸潮 ×${d.v}`}</small>
        </button>
      ))}
    </fieldset>
  );
}
