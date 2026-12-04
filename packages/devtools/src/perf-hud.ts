// On-screen perf HUD (#perf in the URL hash): fps, frame time, named spans, draw calls, triangles, pixel ratio.

/** The parts of a three renderer the HUD reads; `info.autoReset` is turned off so a frame's passes add up. */
export interface PerfSource {
  info: { autoReset: boolean; reset(): void; render: { drawCalls: number; triangles: number } };
  getPixelRatio(): number;
}

export interface PerfHud {
  /** Adds `ms` to a named span (sim, render, ...) for this frame. */
  span(name: string, ms: number): void;
  /** Ends a frame: `ms` is the interval since the previous frame. Reads and resets renderer.info. */
  frame(ms: number): void;
}

/** Text refresh interval, ms. */
const REFRESH_MS = 500;

class Hud implements PerfHud {
  private readonly el: HTMLPreElement;
  private readonly spans = new Map<string, number>();
  private n = 0;
  private sum = 0;
  private max = 0;
  private calls = 0;
  private tris = 0;

  private readonly src: PerfSource;

  constructor(src: PerfSource, parent: HTMLElement) {
    this.src = src;
    src.info.autoReset = false;
    this.el = document.createElement('pre');
    this.el.id = 'perf-hud';
    this.el.style.cssText =
      'position:fixed;left:4px;bottom:4px;margin:0;padding:4px 6px;z-index:99;pointer-events:none;' +
      'font:11px/1.35 ui-monospace,monospace;color:#9f9;background:#000a;border-radius:4px';
    parent.append(this.el);
  }

  span(name: string, ms: number): void {
    this.spans.set(name, (this.spans.get(name) ?? 0) + ms);
  }

  frame(ms: number): void {
    this.n++;
    this.sum += ms;
    if (ms > this.max) this.max = ms;
    this.calls = this.src.info.render.drawCalls;
    this.tris = this.src.info.render.triangles;
    this.src.info.reset();
    if (this.sum >= REFRESH_MS) this.flush();
  }

  private flush(): void {
    const avg = this.sum / this.n;
    let parts = '';
    for (const [k, v] of this.spans) {
      parts += `${parts ? ' · ' : ''}${k} ${(v / this.n).toFixed(2)}`;
      this.spans.set(k, 0);
    }
    this.el.textContent =
      `${Math.round(1000 / avg)} fps · ${avg.toFixed(1)} ms (max ${this.max.toFixed(1)})\n` +
      (parts ? `${parts} ms\n` : '') +
      `${this.calls} calls · ${(this.tris / 1000).toFixed(0)}k tris · ×${this.src.getPixelRatio().toFixed(2)}`;
    this.el.dataset.calls = String(this.calls);
    this.el.dataset.tris = String(this.tris);
    this.n = 0;
    this.sum = 0;
    this.max = 0;
  }
}

/** Mounts the HUD when the URL hash contains `perf`; otherwise returns null (call sites use `hud?.frame(ms)`).
 *  The element (`#perf-hud`) also carries `data-calls` / `data-tris` for e2e budget checks. */
export function perfHud(src: PerfSource, parent: HTMLElement = document.body): PerfHud | null {
  return location.hash.includes('perf') ? new Hud(src, parent) : null;
}
