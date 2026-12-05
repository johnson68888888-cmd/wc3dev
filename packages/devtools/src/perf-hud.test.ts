// perfHud: only with #perf; per-frame spans averaged over the refresh window; data-calls / data-tris for e2e.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type PerfSource, perfHud } from './perf-hud.ts';

type FakeEl = { id: string; style: { cssText: string }; textContent: string; dataset: Record<string, string> };

function setup(hash: string): { src: PerfSource; parent: HTMLElement; el: () => FakeEl | undefined } {
  vi.stubGlobal('location', { hash });
  vi.stubGlobal('document', {
    createElement: (): FakeEl => ({ id: '', style: { cssText: '' }, textContent: '', dataset: {} }),
  });
  const els: FakeEl[] = [];
  const parent = { append: (e: FakeEl) => els.push(e) } as unknown as HTMLElement;
  const render = { drawCalls: 0, triangles: 0 };
  const src: PerfSource = { info: { autoReset: true, reset: vi.fn(), render }, getPixelRatio: () => 1.5 };
  return { src, parent, el: () => els[0] };
}

afterEach(() => vi.unstubAllGlobals());

describe('perfHud', () => {
  it('is null without #perf and touches nothing', () => {
    const { src, parent, el } = setup('#webgl');
    expect(perfHud(src, parent)).toBeNull();
    expect(src.info.autoReset).toBe(true);
    expect(el()).toBeUndefined();
  });

  it('turns autoReset off, resets each frame and shows averages after 500 ms of frames', () => {
    const { src, parent, el } = setup('#webgl#perf');
    const hud = perfHud(src, parent);
    expect(src.info.autoReset).toBe(false);
    expect(el()?.id).toBe('perf-hud');
    src.info.render.drawCalls = 42;
    src.info.render.triangles = 12_345;
    for (const ms of [20, 30, 250]) {
      hud?.span('sim', 2);
      hud?.frame(ms);
    }
    expect(src.info.reset).toHaveBeenCalledTimes(3);
    expect(el()?.textContent).toBe('');
    hud?.span('sim', 2);
    hud?.frame(200);
    expect(el()?.textContent).toBe('8 fps · 125.0 ms (max 250.0)\nsim 2.00 ms\n42 calls · 12k tris · ×1.50');
    expect(el()?.dataset).toEqual({ calls: '42', tris: '12345' });
  });
});
