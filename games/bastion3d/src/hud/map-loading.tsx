// Warcraft III-style full-screen map loading screen shown while booting the 3D engine, generating the map,
// baking terrain splats/foliage and warming GPU shaders.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import loadingBgUrl from '../assets/loading-bg.webp';
import { DIFFICULTIES } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES, type MapSpec } from '../data/map.ts';
import { customRuleCount, estMatchMinutes, type GameRules, RULE_OPTIONS } from '../data/rules.ts';
import { type LoadScreenState, loadScreen } from '../engine-bridge.ts';
import { Icon } from './icons/icon.tsx';
import { loadingMapTitle, pickLoadingTip } from './loading-tips.ts';
import { getCachedPreview, paintMapPreview, previewMap } from './map-preview.ts';

const MODE_EYEBROW: Record<LoadScreenState['mode'], string> = {
  new: 'BASTION 3D · 战役地图载入',
  load: 'BASTION 3D · 战局存档载入',
  replay: 'BASTION 3D · 战场回放载入',
};

let bgPreloaded = false;
/** Warms the browser image cache for the backdrop art while the launcher is open so frame 0 has no blank flash. */
function preloadBackdrop(): void {
  if (bgPreloaded || typeof Image === 'undefined') return;
  bgPreloaded = true;
  const img = new Image();
  img.src = loadingBgUrl;
}

function ruleLabel<K extends keyof typeof RULE_OPTIONS>(k: K, v: unknown): string {
  return RULE_OPTIONS[k].find((o) => o.v === v)?.label ?? String(v);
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
        <span>
          森林 <b>{MAP_CHOICES.trees.options[map.trees]}</b>
        </span>
      </div>
    </div>
  );
}

function ForcesPanel({ map, diff, rules }: { map?: MapSpec; diff?: number; rules?: GameRules }): JSX.Element | null {
  if (!map || !rules) return null;
  const d = diff ?? 1;
  const firstMin = +(rules.firstWave / 60).toFixed(1);
  const customN = customRuleCount(rules, map.trees);
  return (
    <>
      <div class="wload-forces">
        <div class="wload-force ally well">
          <span class="wload-portrait">
            <Icon name="iron" />
          </span>
          <div class="wload-force-body">
            <div class="wload-force-head">
              <b>孤城守军</b>
              <small>己方阵营</small>
            </div>
            <p>
              初始 {rules.startRangers} 游侠 · {rules.startGold} 金 / {rules.startWood} 木 · 领土
              {ruleLabel('terrMul', rules.terrMul)}
            </p>
          </div>
        </div>
        <div class="wload-force foe well">
          <span class="wload-portrait">
            <Icon name="foe:boss" />
          </span>
          <div class="wload-force-body">
            <div class="wload-force-head">
              <b>亡灵尸潮</b>
              <small>
                {diffNameOf(d)} ×{d}
              </small>
            </div>
            <p>
              共 {rules.waves} 波 · 首波 {firstMin} 分钟后 · 预计 ~{estMatchMinutes(rules)} 分钟 · 终局尸王降临
            </p>
          </div>
        </div>
      </div>
      <div class="wload-tags">
        <span>{MAP_CHOICES.biome.options[map.biome]}</span>
        <span>{MAP_CHOICES.relief.options[map.relief]}</span>
        <span>水域：{MAP_CHOICES.water.options[map.water]}</span>
        <span>天气：{MAP_CHOICES.weather.options[map.weather]}</span>
        <span>战争迷雾：{MAP_CHOICES.fog.options[map.fog]}</span>
        {customN > 0 && <span class="custom">自定义规则 ×{customN}</span>}
      </div>
    </>
  );
}

function LoadingHeader({ state }: { state: LoadScreenState }): JSX.Element {
  const m = state.map;
  const r = state.rules;
  const title = state.title ?? (m ? loadingMapTitle(m) : '尸潮孤城');
  const sz = m ? MAP_SIZES[m.size] : 0;
  const sub =
    state.sub ??
    (m && r
      ? `${MAP_CHOICES.size.options[m.size]}地图 ${sz}×${sz} · ${diffNameOf(state.diff ?? 1)}难度 · ${r.waves} 波尸潮`
      : '黑暗降临前，筑起最后的孤城防线');
  return (
    <header class="wload-head">
      <div class="wload-eyebrow">{MODE_EYEBROW[state.mode]}</div>
      <h1>{title}</h1>
      <div class="wload-sub">{sub}</div>
    </header>
  );
}

function LoadingBar({ progress, stage }: { progress: number; stage: string }): JSX.Element {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <footer class="wload-foot">
      <div class="wload-bar-head">
        <span class="wload-stage">{stage || '正在载入战场…'}</span>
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

/** Warcraft III-style full-screen map loading overlay (mounted in both LauncherShell and full Hud). */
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
            <ForcesPanel map={state.map} diff={state.diff} rules={state.rules} />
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
