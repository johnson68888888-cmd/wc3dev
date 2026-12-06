// Frame loop shared by the games: frame interval, clamped dt, adaptive quality and perf HUD feeds, loading fade.
import type * as THREE from 'three/webgpu';

declare global {
  interface Window {
    /** Set after a game's first frame (e2e waits for it). */
    __ready?: boolean;
  }
}

export interface FrameOpts {
  /** Longest simulated step, s (a stalled tab must not jump the game ahead). Default 0.1. */
  maxDt?: number;
  /** Fed every frame interval (`autoQuality`). */
  scale?: { frame(ms: number): void } | null;
  /** Fed after the step (`perfHud`; null when the HUD is off). */
  perf?: { frame(ms: number): void } | null;
  /** Faded out after the first frame. */
  loading?: HTMLElement | null;
  /** Called once after the first frame (after `window.__ready` is set). */
  first?: () => void;
}

/**
 * Runs `step(dt, ms)` on the renderer's animation loop: `ms` is the real frame interval, `dt` it clamped, in s.
 * After the first frame: `window.__ready = true`, the loading element fades, `first()` runs.
 */
export function runFrames(
  renderer: THREE.WebGPURenderer,
  step: (dt: number, ms: number) => void,
  opts: FrameOpts = {},
): void {
  const maxDt = opts.maxDt ?? 0.1;
  let last = performance.now();
  let first = true;
  void renderer.setAnimationLoop((now: number) => {
    const ms = now - last;
    last = now;
    opts.scale?.frame(ms);
    step(Math.min(maxDt, ms / 1000), ms);
    opts.perf?.frame(ms);
    if (!first) return;
    first = false;
    window.__ready = true;
    fadeOut(opts.loading ?? null);
    opts.first?.();
  });
}

/** Fades `el` out (its CSS transitions opacity) and removes it; input passes through while it fades. */
export function fadeOut(el: HTMLElement | null, ms = 900): void {
  if (!el) return;
  el.style.opacity = '0';
  el.style.pointerEvents = 'none';
  setTimeout(() => el.remove(), ms);
}
