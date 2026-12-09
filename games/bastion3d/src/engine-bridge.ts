// Async bridge between the instant-boot launcher UI and the lazily loaded 3D WebGPU engine (engine.ts).
import { signal } from '@preact/signals';
import type { MapSpec } from './data/map.ts';
import type { GameRules } from './data/rules.ts';
import type { GfxKey } from './data/settings.ts';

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

/** Live status text displayed on the launcher bar while booting the 3D engine / building the first map. */
export const bootStage = signal('');

let loader: (() => Promise<EngineApi>) | null = null;
let loaded: EngineApi | null = null;
let loading: Promise<EngineApi> | null = null;
let hooks: EngineHooks | null = null;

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

/** Yields one animation frame so Preact paints the latest bootStage label before heavy sync work runs. */
export const paintFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** Starts a new match from the launcher (booting the 3D engine lazily on the first launch). */
export async function launchStartGame(diff: number, map: MapSpec, rules: GameRules): Promise<void> {
  if (!loaded) {
    bootStage.value = '启动 3D 引擎…';
    await paintFrame();
  }
  const api = await ensureEngine();
  bootStage.value = '生成世界地图…';
  await paintFrame();
  try {
    await api.startGame(diff, map, rules);
  } finally {
    bootStage.value = '';
  }
}

/** Loads the newest save slot from the launcher (booting the 3D engine first if needed). */
export async function launchLoadNewest(): Promise<void> {
  if (!loaded) {
    bootStage.value = '启动 3D 引擎…';
    await paintFrame();
  }
  const api = await ensureEngine();
  bootStage.value = '载入存档世界…';
  await paintFrame();
  try {
    await api.loadNewest();
  } finally {
    bootStage.value = '';
  }
}

/** Plays a replay file from the launcher (booting the 3D engine first if needed). */
export async function launchPlayReplay(text: string): Promise<string> {
  if (!loaded) {
    bootStage.value = '启动 3D 引擎…';
    await paintFrame();
  }
  const api = await ensureEngine();
  bootStage.value = '载入回放战场…';
  await paintFrame();
  try {
    return await api.playReplay(text);
  } finally {
    bootStage.value = '';
  }
}

/** Downloads the current match's replay from the end screen (engine is already running). */
export function launchSaveReplay(): void {
  loaded?.saveReplay();
}
