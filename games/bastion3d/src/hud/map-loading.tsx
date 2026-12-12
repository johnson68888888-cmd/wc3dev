// Full-screen map loading screen shown while booting the 3D engine, generating the map, baking terrain and warming
// shaders: title, map preview, the match in a few facts, one tip, the progress bar.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import loadingBgUrl from '../assets/loading-bg.webp';
import { DIFFICULTIES } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES, type MapSpec } from '../data/map.ts';
import { customRuleCount, estMatchMinutes, type GameRules } from '../data/rules.ts';
import { type LoadScreenState, loadScreen } from '../engine-bridge.ts';
import { Icon } from './icons/icon.tsx';
import { loadingMapTitle, pickLoadingTip } from './loading-tips.ts';
import { getCachedPreview, paintMapPreview, previewMap } from './map-preview.ts';

const MODE_EYEBROW: Record<LoadScreenState['mode'], string> = {
  new: '载入地图',
  load: '载入存档',
  replay: '载入回放',
};

let bgPreloaded = false;
/** Warms the browser image cache for the backdrop art while the launcher is open so frame 0 has no blank flash. */
function preloadBackdrop(): void {
  if (bgPreloaded || typeof Image === 'undefined') return;
  bgPreloaded = true;
  const img = new Image();
  img.src = loadingBgUrl;
}

function diffNameOf(diff: number): string {
  return DIFFICULTIES.find((d) => d.v === diff)?.name ?? '普通';
}

function MapPreviewPlaque({ map }: { map?: MapSpec }): JSX.Element {
  const cvRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!map) return;
    const freePick = map.spawn === 'pick';
    const hit = getCachedPreview(map);
    if (hit) {
      paintMapPreview(cvRef.current, hit.img, freePick ? -1 : hit.cx, freePick ? -1 : hit.cz);
      return;
    }
    previewMap(map, (img, cx, cz) => paintMapPreview(cvRef.current, img, freePick ? -1 : cx, freePick ? -1 : cz));
  }, [map]);

  if (!map) {
    return (
      <div class="wload-map-col frame">
        <div class="wload-emblem-box well">
          <Icon name="cc" />
          <span>重返孤城防线</span>
        </div>
      </div>
    );
  }
  const sz = MAP_SIZES[map.size];
  return (
    <div class="wload-map-col frame">
      <div class="wload-map-head">
        <span>战术地图</span>
        <b class="num">
          {sz}×{sz} m
        </b>
      </div>
      <div class="wload-map-frame well">
        <i class="wload-dir n">北</i>
        <i class="wload-dir s">南</i>
        <i class="wload-dir w">西</i>
        <i class="wload-dir e">东</i>
        <canvas ref={cvRef} class="wload-preview" aria-label="载入地图预览" />
      </div>
      <div class="wload-map-meta">
        <span>
          种子 <b class="num">#{map.seed}</b>
        </span>
        <span>
          出生 <b>{MAP_CHOICES.spawn.options[map.spawn]}</b>
        </span>
      </div>
    </div>
  );
}

/** The match in a few facts: difficulty, waves, first wave, start, setting and custom rules. */
function BriefFacts({ map, diff, rules }: { map?: MapSpec; diff?: number; rules?: GameRules }): JSX.Element | null {
  if (!map || !rules) return null;
  const d = diff ?? 1;
  const customN = customRuleCount(rules, map.trees);
  const facts: [string, string, string?][] = [
    ['难度', `${diffNameOf(d)} ×${d}`, 'hot'],
    ['尸潮', `${rules.waves} 波 · 约 ${estMatchMinutes(rules)} 分钟`, 'hot'],
    ['首波', `${+(rules.firstWave / 60).toFixed(1)} 分钟后`],
    ['开局', `${rules.startRangers} 游侠 · ${rules.startGold} 金`],
    ['环境', `${MAP_CHOICES.biome.options[map.biome]} · ${MAP_CHOICES.weather.options[map.weather]}`],
    ['规则', customN > 0 ? `自定义 ${customN} 项` : '标准', customN > 0 ? 'custom' : undefined],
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
  const title = state.title ?? (m ? loadingMapTitle(m) : '尸潮孤城');
  const sz = m ? MAP_SIZES[m.size] : 0;
  const o = MAP_CHOICES;
  const sub =
    state.sub ??
    (m && r
      ? `${o.size.options[m.size]} ${sz}×${sz} 米 · ${o.relief.options[m.relief]} · 水域${o.water.options[m.water]}`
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
        <span class="wload-stage">{stage || '载入中…'}</span>
        <b class="wload-pct num">{pct}%</b>
      </div>
      <div
        class="wload-bar-track frame"
        role="progressbar"
        aria-label="地图载入进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div class="wload-bar-fill" style={{ width: `${pct}%` }} />
        <i class="wload-tick t1" />
        <i class="wload-tick t2" />
        <i class="wload-tick t3" />
      </div>
    </footer>
  );
}

/** Full-screen map loading overlay (mounted in both LauncherShell and full Hud). */
export function MapLoadingScreen(): JSX.Element | null {
  preloadBackdrop();
  const state = loadScreen.value;
  if (!state) return null;
  const tip = pickLoadingTip(state.tipSeed);
  return (
    <div id="map-load" class="wload" role="status" aria-live="polite">
      <img class="wload-bg" src={loadingBgUrl} alt="" aria-hidden="true" />
      <div class="wload-vignette" aria-hidden="true" />
      <div class="wload-inner">
        <LoadingHeader state={state} />
        <section class="wload-main">
          <MapPreviewPlaque map={state.map} />
          <div class="wload-brief frame">
            <div class="wload-brief-head">
              <Icon name="cc" />
              <h2>战前简报</h2>
            </div>
            <BriefFacts map={state.map} diff={state.diff} rules={state.rules} />
            <div class="wload-tip well">
              <span class="wload-tip-ic">
                <Icon name={tip.icon} />
              </span>
              <div class="wload-tip-body">
                <b>{tip.title}</b>
                <p>{tip.body}</p>
              </div>
            </div>
          </div>
        </section>
        <LoadingBar progress={state.progress} stage={state.stage} />
      </div>
    </div>
  );
}
