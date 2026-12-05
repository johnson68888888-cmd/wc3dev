// runFrames: real frame interval to the quality / perf feeds, clamped dt to the step, first-frame hook once.
import type * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { fadeOut, runFrames } from './frames.ts';

function fakeRenderer(): { r: THREE.WebGPURenderer; tick(now: number): void } {
  let loop: ((now: number) => void) | null = null;
  const r = { setAnimationLoop: (cb: (now: number) => void) => (loop = cb) } as unknown as THREE.WebGPURenderer;
  return { r, tick: (now) => loop?.(now) };
}

describe('runFrames', () => {
  it('feeds real intervals, clamps dt and sets __ready and calls first once', () => {
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    vi.stubGlobal('window', {});
    const { r, tick } = fakeRenderer();
    const steps: [number, number][] = [];
    const scaled: number[] = [];
    const perf: number[] = [];
    const first = vi.fn();
    runFrames(r, (dt, ms) => steps.push([dt, ms]), {
      maxDt: 0.05,
      scale: { frame: (ms) => scaled.push(ms) },
      perf: { frame: (ms) => perf.push(ms) },
      first,
    });
    tick(1016);
    tick(1316);
    expect(steps).toEqual([
      [0.016, 16],
      [0.05, 300],
    ]);
    expect(scaled).toEqual([16, 300]);
    expect(perf).toEqual([16, 300]);
    expect(first).toHaveBeenCalledTimes(1);
    expect(window.__ready).toBe(true);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});

describe('fadeOut', () => {
  it('fades, lets input through, then removes the element', () => {
    vi.useFakeTimers();
    const el = { style: {} as CSSStyleDeclaration, remove: vi.fn() };
    fadeOut(el as unknown as HTMLElement, 900);
    expect(el.style.opacity).toBe('0');
    expect(el.style.pointerEvents).toBe('none');
    expect(el.remove).not.toHaveBeenCalled();
    vi.advanceTimersByTime(900);
    expect(el.remove).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
