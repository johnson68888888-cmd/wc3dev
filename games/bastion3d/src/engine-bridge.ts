// Async bridge between the instant-boot launcher UI and the lazily loaded 3D WebGPU engine (engine.ts),
// including Warcraft III-style map loading screen progress state.
import { signal } from '@preact/signals';
import { LOAD } from './data/load.ts';
import type { MapSpec } from './data/map.ts';
import type { GameRules } from './data/rules.ts';
import type { GfxKey } from './data/settings.ts';
import { ALLOW_WEBGL, NO_DRAW, TEST } from './env.ts';

export interface EngineApi {
  startGame(diff: number, map: MapSpec, rules: GameRules): Promise<void> | undefined;
  loadNewest(): Promise<void>;
  playReplay(text: string): Promise<string>;
  saveReplay(): void;
}

export interface EngineHooks {
  applyGfx(v: GfxKey): void;
  rebindInput(): void;
}

export interface LoadScreenState {
  mode: 'new' | 'load' | 'replay';
  progress: number;
  stage: string;
  tipSeed: number;
  map?: MapSpec;
  diff?: number;
  rules?: GameRules;
  title?: string;
  sub?: string;
}

/** Live status text displayed on the launcher bar while booting the 3D engine / building the first map. */
export const bootStage = signal('');
/** Live Warcraft III-style full-screen map loading state (non-null while entering a match / save / replay). */
export const loadScreen = signal<LoadScreenState | null>(null);

let loader: (() => Promise<EngineApi>) | null = null;
let loaded: EngineApi | null = null;
let loading: Promise<EngineApi> | null = null;
let hooks: EngineHooks | null = null;
let tipSeq = 0;
let loadOpenedAt = 0;

declare global {
  interface Window {
    /** Stages of the last load, ms after it opened (e2e and `PERF=1` read it). */
    __loadLog?: [stage: string, ms: number][];
  }
}
const fastMode = (): boolean => TEST || NO_DRAW || ALLOW_WEBGL;

/** Registered by main.ts so main.ts owns the dynamic import of engine.ts. */
export function setEngineLoader(fn: () => Promise<EngineApi>): void {
  loader = fn;
}

/** Registered by engine.ts once its renderer and input controller exist. */
export function registerEngineHooks(next: EngineHooks): void {
  hooks = next;
}

/** Marks an eagerly booted engine as already loaded so subsequent launcher actions reuse it directly. */
export function setLoadedEngine(api: EngineApi): void {
  loaded = api;
}

/** Applies a graphics preset immediately when the 3D engine is already running (otherwise applied at boot). */
export function applyGfxLive(v: GfxKey): void {
  hooks?.applyGfx(v);
}

/** Rebinds live input keys when the 3D engine is already running (otherwise read at boot). */
export function rebindInputLive(): void {
  hooks?.rebindInput();
}

/** Updates both the WC3 loading screen progress bar (monotonic) and the launcher status text. */
function setLoadProgress(progress: number, stage: string): void {
  bootStage.value = stage;
  window.__loadLog?.push([stage, Math.round(performance.now() - loadOpenedAt)]);
  const cur = loadScreen.value;
  if (cur) loadScreen.value = { ...cur, progress: Math.max(cur.progress, Math.min(100, progress)), stage };
}

/** Yields one animation frame so Preact paints the latest progress stage before heavy sync work runs. */
const paintFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** Yields a paint frame during interactive map loading so the WC3 progress bar steps smoothly. */
export async function loadTick(progress: number, stage: string): Promise<void> {
  setLoadProgress(progress, stage);
  if (!fastMode() && loadScreen.value) await paintFrame();
}

const pauseMs = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function openLoad(init: Omit<LoadScreenState, 'tipSeed'>): void {
  bootStage.value = init.stage;
  loadOpenedAt = performance.now();
  window.__loadLog = [[init.stage, 0]];
  if (fastMode()) return;
  loadScreen.value = { ...init, tipSeed: (init.map?.seed ?? 0) + ++tipSeq };
}

async function finishLoad(doneStage: string): Promise<void> {
  if (loadScreen.value) {
    setLoadProgress(100, doneStage);
    await paintFrame();
    await pauseMs(LOAD.doneHoldMs);
  } else window.__loadLog?.push([doneStage, Math.round(performance.now() - loadOpenedAt)]);
  loadScreen.value = null;
  bootStage.value = '';
}

/** Loads and initializes the 3D engine once; concurrent callers share the same promise. */
function ensureEngine(): Promise<EngineApi> {
  if (loaded) return Promise.resolve(loaded);
  if (loading) return loading;
  if (!loader) return Promise.reject(new Error('engine loader not registered'));
  const load = loader;
  loading = load()
    .then((api) => {
      loaded = api;
      return api;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** Starts a new match from the launcher (booting the 3D engine lazily on the first launch). */
export async function launchStartGame(diff: number, map: MapSpec, rules: GameRules): Promise<void> {
  openLoad({
    mode: 'new',
    progress: 10,
    stage: loaded ? '正在准备战场地图…' : '正在唤起 3D WebGPU 引擎…',
    map,
    diff,
    rules,
  });
  if (!fastMode()) await paintFrame();
  try {
    if (!loaded) await loadTick(20, '正在加载 3D 渲染与着色器模块…');
    const api = await ensureEngine();
    await loadTick(44, '正在生成地形地貌、森林与行军路径…');
    await api.startGame(diff, map, rules);
    await finishLoad('守军集结完毕，进入孤城！');
  } catch (err) {
    loadScreen.value = null;
    bootStage.value = '';
    throw err;
  }
}

/** Loads the newest save slot from the launcher (booting the 3D engine first if needed). */
export async function launchLoadNewest(meta?: { wave: number; map: string; difficulty: string }): Promise<void> {
  const title = meta ? `继续战役 · 第 ${meta.wave} 波` : '载入战局存档';
  const sub = meta ? `${meta.map} · ${meta.difficulty}难度` : '恢复上次保存的孤城防线与守军状态';
  openLoad({
    mode: 'load',
    progress: 12,
    stage: loaded ? '正在读取本地存档…' : '正在唤起 3D WebGPU 引擎…',
    title,
    sub,
  });
  if (!fastMode()) await paintFrame();
  try {
    if (!loaded) await loadTick(24, '正在加载 3D 渲染与着色器模块…');
    const api = await ensureEngine();
    await loadTick(48, '正在还原地图布局与建筑防线…');
    await api.loadNewest();
    await finishLoad('存档载入完成，重返战场！');
  } catch (err) {
    loadScreen.value = null;
    bootStage.value = '';
    throw err;
  }
}

/** Plays a replay file from the launcher (booting the 3D engine first if needed). */
export async function launchPlayReplay(text: string): Promise<string> {
  openLoad({
    mode: 'replay',
    progress: 12,
    stage: loaded ? '正在解析战场回放…' : '正在唤起 3D WebGPU 引擎…',
    title: '载入战场回放',
    sub: '按原始随机种子与指令流逐帧重演战局',
  });
  if (!fastMode()) await paintFrame();
  try {
    if (!loaded) await loadTick(24, '正在加载 3D 渲染与着色器模块…');
    const api = await ensureEngine();
    await loadTick(48, '正在重建回放地形与初始部队…');
    const err = await api.playReplay(text);
    if (err) {
      loadScreen.value = null;
      bootStage.value = '';
      return err;
    }
    await finishLoad('回放战场已就绪！');
    return '';
  } catch (e) {
    loadScreen.value = null;
    bootStage.value = '';
    throw e;
  }
}

/** Downloads the current match's replay from the end screen (engine is already running). */
export function launchSaveReplay(): void {
  loaded?.saveReplay();
}
