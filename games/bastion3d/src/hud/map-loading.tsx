// Full-screen map loading screen shown while booting the 3D engine, generating the map, baking terrain and warming
// shaders: the castle painting, map title and one tip (a featured map's features instead) at the left, the brief
// (map, facts, horde) at the right, progress.

import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { type LoadScreenState, loadScreen } from '../app/engine-bridge.ts';
import { BLOAT } from '../data/bloat.ts';
import { FATHER } from '../data/father.ts';
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { DIFFICULTIES, HELL } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES, type MapSpec } from '../data/map.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { RAM } from '../data/ram.ts';
import { customRuleCount, estMatchMinutes, firstWaveSeconds, type GameRules } from '../data/rules.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { t } from '../i18n/t.ts';
import { CastleBg, preloadCastle } from './castle-bg.tsx';
import { Icon, type IconName } from './icons/icon.tsx';
import { loadingMapTitle, pickLoadingTip } from './loading-tips.ts';
import { getCachedPreview, paintMapPreview, previewMap } from './map-preview.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const MODE_EYEBROW: Record<LoadScreenState['mode'], string> = {
  new: t`载入地图`,
  load: t`载入存档`,
  replay: t`载入回放`,
};

function diffNameOf(diff: number): string {
  return DIFFICULTIES.find((d) => d.v === diff)?.name ?? t`普通`;
}

/** The map preview in the brief, its north marked; the emblem when loading a save (no map spec). */
function MapPreviewPlaque({ map }: { map?: MapSpec }): JSX.Element {
  const cvRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (!map) return;
    const freePick = map.spawn === 'pick';
    const hit = getCachedPreview(map);
    if (hit) {
      paintMapPreview(cvRef.current, hit.img, freePick ? -1 : hit.cx, freePick ? -1 : hit.cz, MAP_SIZES[map.size]);
      return;
    }
    previewMap(map, (img, cx, cz) =>
      paintMapPreview(cvRef.current, img, freePick ? -1 : cx, freePick ? -1 : cz, MAP_SIZES[map.size]),
    );
  }, [map]);
  if (!map)
    return (
      <div class="wload-emblem-box well">
        <Icon name="cc" />
        <span>{t`重返孤城防线`}</span>
      </div>
    );
  return (
    <div class="wload-map-frame">
      <i class="wload-dir">{t`北`}</i>
      <canvas ref={cvRef} class="wload-preview" aria-label={t`载入地图预览`} />
    </div>
  );
}

/** The zombie kinds a match of `waves` waves meets, in the order they show up. */
function hordeOf(waves: number, hell: boolean): { icon: IconName; name: string }[] {
  const out: { icon: IconName; name: string }[] = [
    { icon: 'foe:walker', name: ZT[ZTYPE.walker].name },
    { icon: 'foe:runner', name: ZT[ZTYPE.runner].name },
    { icon: 'foe:fat', name: ZT[ZTYPE.fat].name },
  ];
  if (waves >= BLOAT.from) out.push({ icon: 'foe:bloat', name: SPECIAL_STATS.bloat.name });
  if (waves >= RAM.from) out.push({ icon: 'foe:ram', name: SPECIAL_STATS.ram.name });
  out.push({ icon: 'foe:king', name: ZT[ZTYPE.boss].name });
  if (hell) out.push({ icon: 'foe:father', name: FATHER.name });
  return out;
}

function Horde({ rules, diff }: { rules?: GameRules; diff?: number }): JSX.Element | null {
  if (!rules) return null;
  return (
    <div class="wload-horde">
      <span>{t`本图尸群`}</span>
      {hordeOf(rules.waves, diff === HELL.v).map((h) => (
        <span key={h.icon} class="wload-foe" {...tipHandlers(tipOf(h.name))}>
          <Icon name={h.icon} />
        </span>
      ))}
    </div>
  );
}

/** The match in a few facts: difficulty, waves, first wave, start, setting and custom rules. */
function BriefFacts({ map, diff, rules }: { map?: MapSpec; diff?: number; rules?: GameRules }): JSX.Element | null {
  if (!map || !rules) return null;
  const d = diff ?? 1;
  const customN = customRuleCount(rules, map.trees, d);
  const facts: [string, string, string?][] = [
    [t`难度`, `${diffNameOf(d)} ×${d}`, 'hot'],
    [
      t`尸潮`,
      rules.endless ? t`无尽试炼 · 摧毁主巢获胜` : t`${rules.waves} 波 · 约 ${estMatchMinutes(rules)} 分钟`,
      'hot',
    ],
    ...(d === HELL.v
      ? [[t`首领`, t`第 ${HELL.kingWave} 波尸王 · 第 ${HELL.waves} 波天父`, 'hot'] as [string, string, string]]
      : []),
    [t`首波`, t`${+(firstWaveSeconds(rules) / 60).toFixed(1)} 分钟后`],
    [t`开局`, t`${rules.startRangers} 游侠 · ${rules.startGold} 金`],
    [t`环境`, `${MAP_CHOICES.biome.options[map.biome]} · ${MAP_CHOICES.weather.options[map.weather]}`],
    [t`规则`, customN > 0 ? t`自定义 ${customN} 项` : t`标准`, customN > 0 ? 'custom' : undefined],
  ];
  return (
    <dl class="wload-facts">
      {facts.map(([k, v, c]) => (
        <div key={k} class={c}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function LoadingHeader({ state }: { state: LoadScreenState }): JSX.Element {
  const m = state.map;
  const r = state.rules;
  const title = state.title ?? (m ? loadingMapTitle(m) : t`尸潮孤城`);
  const sz = m ? MAP_SIZES[m.size] : 0;
  const o = MAP_CHOICES;
  const sub =
    state.sub ??
    (m && r
      ? t`${o.size.options[m.size]} ${sz}×${sz} 米 · ${o.relief.options[m.relief]} · 水域${o.water.options[m.water]}`
      : '');
  return (
    <header class="wload-head">
      <div class="wload-eyebrow">{MODE_EYEBROW[state.mode]}</div>
      <h1>{title}</h1>
      {sub && <div class="wload-sub">{sub}</div>}
    </header>
  );
}

function LoadingBar({ progress, stage }: { progress: number; stage: string }): JSX.Element {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <footer class="wload-foot">
      <div class="wload-bar-head">
        <span class="wload-stage">{stage || t`载入中…`}</span>
        <b class="wload-pct num">{pct}%</b>
      </div>
      <div
        class="wload-bar-track frame"
        role="progressbar"
        aria-label={t`地图载入进度`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div class="wload-bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </footer>
  );
}

/** Full-screen map loading overlay (mounted in both LauncherShell and full Hud). */
export function MapLoadingScreen(): JSX.Element | null {
  preloadCastle();
  const state = loadScreen.value;
  if (!state) return null;
  const tip = pickLoadingTip(state.tipSeed);
  const feats = state.map ? findMapPreset(state.map)?.layer.features : undefined;
  return (
    <div id="map-load" class="wload" role="status" aria-live="polite">
      <CastleBg cls="wload-bg" />
      <div class="wload-vignette" aria-hidden="true" />
      <div class="wload-inner">
        <div class="wload-left">
          <LoadingHeader state={state} />
          <div class="wload-tip">
            <span class="wload-tip-ic">
              <Icon name={tip.icon} />
            </span>
            <div class="wload-tip-body">
              <b>{feats ? t`本图特色` : tip.title}</b>
              {feats ? feats.map((f) => <p key={f}>{f}</p>) : <p>{tip.body}</p>}
            </div>
          </div>
        </div>
        <aside class="wload-brief frame">
          <header class="wload-brief-head">
            <h2>{t`战前简报`}</h2>
            {state.map && <small class="num">{t`种子 #${state.map.seed}`}</small>}
          </header>
          <MapPreviewPlaque map={state.map} />
          <BriefFacts map={state.map} diff={state.diff} rules={state.rules} />
          <Horde rules={state.rules} diff={state.diff} />
        </aside>
        <LoadingBar progress={state.progress} stage={state.stage} />
      </div>
    </div>
  );
}
