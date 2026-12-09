// @vitest-environment happy-dom
// Idle HUD ticks re-render nothing; a gold change re-renders the top bar within one tick; the settings pane exists
// only while its popover is open.
import { options, type VNode } from 'preact';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { HUD } from '../data/view.ts';
import { G } from '../game-state.ts';
import { hudUpdate, mountHud } from './hud.tsx';

vi.mock('../minimap.ts', () => ({ minimapInit: () => {}, minimapUpdate: () => {}, minimapDirty: () => {} }));
vi.mock('./map-preview.ts', () => ({ previewMap: () => {} }));
vi.mock('../camera.ts', () => ({
  input: { pointer: { touch: false }, locked: false, unlock: () => {} },
  camFocus: () => {},
  CAM: { yaw: 0 },
}));
// render.ts awaits a WebGPU renderer at import: stand in no-op objects for everything it exports
vi.mock('../render.ts', () => {
  const noop: object = new Proxy(() => noop, {
    get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : noop),
  });
  return {
    canvas: document.createElement('canvas'),
    renderer: noop,
    stage: noop,
    scene: noop,
    camera: noop,
    moon: noop,
    post: noop,
    scale: noop,
    detail: { level: 0, lod: 1 },
    onDetail: () => {},
    applyDetail: () => {},
    setGfx: () => {},
  };
});

const WATCHED = ['TopBar', 'SelPanel', 'GroupBar', 'CommandCard', 'SettingsPane'] as const;
const renders: Record<string, number> = {};
const oldDiffed = options.diffed;

beforeAll(() => {
  options.diffed = (v: VNode) => {
    if (typeof v.type === 'function' && WATCHED.includes(v.type.name as (typeof WATCHED)[number])) {
      renders[v.type.name] = (renders[v.type.name] ?? 0) + 1;
    }
    oldDiffed?.(v);
  };
  const root = document.createElement('div');
  document.body.append(root);
  mountHud(root);
});
afterAll(() => {
  options.diffed = oldDiffed;
});

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
async function ticks(n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    hudUpdate(HUD.refreshS);
    await settle();
  }
}
const total = (): number => WATCHED.reduce((a, k) => a + (renders[k] ?? 0), 0);
const reset = (): void => {
  for (const k of WATCHED) renders[k] = 0;
};

test('100 idle ticks re-render none of the polled components', async () => {
  await ticks(2); // the first tick sees the initial signature
  await settle();
  reset();
  await ticks(100);
  console.log(`idle renders per 100 ticks: ${total()} ${JSON.stringify(renders)}`);
  expect(total()).toBe(0);
});

test('a gold change re-renders the top bar within one tick', async () => {
  reset();
  G.gold += 50;
  await ticks(1);
  expect(renders.TopBar).toBeGreaterThanOrEqual(1);
  expect(document.querySelector('#c-gold b')?.textContent).toBe(String(Math.floor(G.gold)));
});

test('the settings pane renders only while the popover is open and stops following the tick when closed', async () => {
  const prefs = document.querySelector('#prefs') as HTMLElement;
  const toggle = (newState: 'open' | 'closed'): void => {
    prefs.dispatchEvent(Object.assign(new Event('toggle'), { newState }));
  };
  reset();
  G.gold += 1;
  await ticks(3);
  expect(renders.SettingsPane ?? 0).toBe(0);
  expect(prefs.querySelector('.pane')).toBeNull();

  toggle('open');
  await settle();
  expect(prefs.querySelector('.pane')).not.toBeNull();
  reset();
  G.gold += 1;
  await ticks(1);
  expect(renders.SettingsPane).toBeGreaterThanOrEqual(1);

  toggle('closed');
  await settle();
  expect(prefs.querySelector('.pane')).toBeNull();
  reset();
  G.gold += 1;
  await ticks(3);
  expect(renders.SettingsPane ?? 0).toBe(0);
});
