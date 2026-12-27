// Async bridge between the instant-boot launcher UI and the lazily loaded 3D WebGPU engine (engine.ts),
// including the full-screen map loading screen's progress state.
import { signal } from '@preact/signals';
import { LOAD } from '../data/load.ts';
import type { MapSpec } from '../data/map.ts';
import type { GameRules } from '../data/rules.ts';
import type { GfxKey } from '../data/settings.ts';
import { t } from '../i18n/t.ts';
import { ALLOW_WEBGL, NO_DRAW, TEST } from './env.ts';

export interface GalleryMod {
  showcaseStep(dt: number): boolean;
  startShowcase(): void;
}

export interface EngineBootOpts {
  /** Eager mode (#test, #units, #webgl): builds default map and warms immediately behind #loading. */
  eager: boolean;
  loadPathDebug?: () => Promise<{ frame(): void } | null>;
  loadGallery?: () => Promise<GalleryMod>;
  onTestStart?: () => void;
}

export interface EngineApi {
  startGame(diff: number, map: MapSpec, rules: GameRules): Promise<void> | undefined;
  loadNewest(): Promise<void>;
  loadSlot(n: number): Promise<void>;
  playReplay(text: string): Promise<string>;
  saveReplay(): void;
  /** Everything the picture shows now is on the GPU. */
  pictureReady(): Promise<void>;
}

export interface EngineHooks {
  applyGfx(v: GfxKey): void;
  applyZoomTarget(distance?: number): void;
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
/** Live full-screen map loading state (non-null while entering a match / save / replay). */
export const loadScreen = signal<LoadScreenState | null>(null);

let loader: (() => Promise<EngineApi>) | null = null;
let loaded: EngineApi | null = null;
let loading: Promise<EngineApi> | null = null;
let hooks: EngineHooks | null = null;
let tipSeq = 0;
let loadOpenedAt = 0;
/** A load the player waits for is under way (its stages show); false while the launcher prepares in the background. */
let open = false;
export const playerWaits = (): boolean => open;
/** The 3D engine runs: what is done now, is done between the frames of a match. */
export const engineUp = (): boolean => !!loaded;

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

/** Apply the new start distance, or just enforce a changed zoom limit on the current view. */
export function applyZoomTarget(distance?: number): void {
  hooks?.applyZoomTarget(distance);
}

/** Rebinds live input keys when the 3D engine is already running (otherwise read at boot). */
export function rebindInputLive(): void {
  hooks?.rebindInput();
}

/** Updates both the loading screen progress bar (monotonic) and the launcher status text. */
function setLoadProgress(progress: number, stage: string): void {
  if (!open) return;
  if (bootStage.value === stage) return;
  bootStage.value = stage;
  window.__loadLog?.push([stage, Math.round(performance.now() - loadOpenedAt)]);
  const cur = loadScreen.value;
  if (cur) loadScreen.value = { ...cur, progress: Math.max(cur.progress, Math.min(100, progress)), stage };
}

/** Yields one animation frame so Preact paints the latest progress stage before heavy sync work runs. */
export const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** Yields a paint frame between loading steps so the progress bar (or the launcher, before the engine is up) stays
 *  smooth; a restart without a loading screen runs through. */
export async function loadTick(progress: number, stage: string): Promise<void> {
  setLoadProgress(progress, stage);
  if (!fastMode() && (open || !loaded)) await nextFrame();
}

const now = Promise.resolve();
let turn: Promise<void> = now;
let sliceFrom = 0;
/** Await before each piece of work of a few ms (a model made ready): behind the launcher the pieces share out over
 *  frames, however many are waiting; for a player who waits they run through. */
export function menuTurn(): Promise<void> {
  if (open || loaded || fastMode()) return now;
  turn = turn.then(async () => {
    if (open || loaded || performance.now() - sliceFrom < LOAD.sliceMs) return;
    await nextFrame();
    sliceFrom = performance.now();
  });
  return turn;
}

const pauseMs = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function openLoad(init: Omit<LoadScreenState, 'tipSeed'>): void {
  open = true;
  bootStage.value = init.stage;
  loadOpenedAt = performance.now();
  window.__loadLog = [[init.stage, 0]];
  if (fastMode()) return;
  loadScreen.value = { ...init, tipSeed: (init.map?.seed ?? 0) + ++tipSeq };
}

function closeLoad(): void {
  open = false;
  loadScreen.value = null;
  bootStage.value = '';
}

async function finishLoad(doneStage: string): Promise<void> {
  if (loadScreen.value) {
    setLoadProgress(100, doneStage);
    await nextFrame();
    const left = LOAD.showMs - (performance.now() - loadOpenedAt);
    if (left > 0) await pauseMs(left);
  } else window.__loadLog?.push([doneStage, Math.round(performance.now() - loadOpenedAt)]);
  closeLoad();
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

/** Begin reading models while the first progress frame is presented, even on a slow GPU start. */
function startEngine(): Promise<EngineApi> {
  if (!loaded) setLoadProgress(20, t`载入渲染模块…`);
  return ensureEngine();
}

/** Starts a new match from the launcher (booting the 3D engine lazily on the first launch). */
export async function launchStartGame(diff: number, map: MapSpec, rules: GameRules): Promise<void> {
  openLoad({
    mode: 'new',
    progress: 10,
    stage: loaded ? t`准备地图…` : t`启动引擎…`,
    map,
    diff,
    rules,
  });
  try {
    const api = await startEngine();
    await loadTick(44, t`生成地形与森林…`);
    await api.startGame(diff, map, rules);
    await api.pictureReady();
    await finishLoad(t`就绪`);
  } catch (err) {
    closeLoad();
    throw err;
  }
}

type LoadBrief = { wave: number; map: string; difficulty: string };

async function runLoad(title: string, sub: string, loadFn: (api: EngineApi) => Promise<void>): Promise<void> {
  openLoad({
    mode: 'load',
    progress: 12,
    stage: loaded ? t`读取存档…` : t`启动引擎…`,
    title,
    sub,
  });
  try {
    const api = await startEngine();
    await loadTick(48, t`还原地图与建筑…`);
    await loadFn(api);
    await api.pictureReady();
    await finishLoad(t`就绪`);
  } catch (err) {
    closeLoad();
    throw err;
  }
}

/** Loads the newest save slot from the launcher (booting the 3D engine first if needed). */
export function launchLoadNewest(meta?: LoadBrief): Promise<void> {
  const title = meta ? t`继续战役 · 第 ${meta.wave} 波` : t`载入战局存档`;
  const sub = meta ? t`${meta.map} · ${meta.difficulty}难度` : '';
  return runLoad(title, sub, (api) => api.loadNewest());
}

/** Loads a specific save slot from the launcher (booting the 3D engine first if needed). */
export function launchLoadSlot(n: number, meta?: LoadBrief): Promise<void> {
  const name = n ? t`存档位 ${n}` : t`快速存档`;
  const title = meta ? t`${name} · 第 ${meta.wave} 波` : t`载入${name}`;
  const sub = meta ? t`${meta.map} · ${meta.difficulty}难度` : '';
  return runLoad(title, sub, (api) => api.loadSlot(n));
}

/** Plays a replay file from the launcher (booting the 3D engine first if needed). */
export async function launchPlayReplay(text: string): Promise<string> {
  openLoad({
    mode: 'replay',
    progress: 12,
    stage: loaded ? t`解析回放…` : t`启动引擎…`,
    title: t`载入战场回放`,
  });
  try {
    const api = await startEngine();
    await loadTick(48, t`重建回放地图…`);
    const err = await api.playReplay(text);
    await api.pictureReady();
    if (err) {
      closeLoad();
      return err;
    }
    await finishLoad(t`就绪`);
    return '';
  } catch (e) {
    closeLoad();
    throw e;
  }
}

/** Downloads the current match's replay from the end screen (engine is already running). */
export function launchSaveReplay(): void {
  loaded?.saveReplay();
}
