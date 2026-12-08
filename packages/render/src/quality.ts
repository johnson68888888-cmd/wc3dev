// Adaptive quality: steps render scale / detail down when frames run over budget, back up when there is headroom.

export interface QualityOptions<T> {
  /** Levels from best to cheapest (pixel ratios, ladder steps, ...). */
  levels: readonly T[];
  /** Frame-time budget, ms (16.7 for 60 fps). */
  targetMs: number;
  /** Frames per measuring window (median of the window decides). */
  window?: number;
  /** Windows in a row with headroom before stepping back up. */
  upAfter?: number;
  start?: number;
}

export interface Quality<T> {
  /** Index into levels (0 = best). */
  readonly level: number;
  /** Current level. */
  readonly value: T;
  /** Number of levels. */
  readonly count: number;
  /** Feed one frame's duration; true when the level changed. No allocation. */
  sample(ms: number): boolean;
  /** Holds a level (a manual quality setting, budget tests) and ignores samples; null resumes adapting. */
  pin(level: number | null): void;
}

/** Over budget: median above target × OVER. Calm: median at most target × CALM (vsync caps the frame interval,
 *  so "at the refresh rate" is the only headroom signal; stepping up is a probe that gets banned if it fails). */
const OVER = 1.2;
const CALM = 1.05;
/** Median above target × FAR: two steps at once (render cost falls about with the pixel count, ~0.6× a step). */
const FAR = 2;
const MAX_BAN = 1000;

class Governor<T> implements Quality<T> {
  level: number;
  private readonly buf: Float32Array;
  private readonly sorted: Float32Array;
  private n = 0;
  private calm = 0;
  /** A level that was too slow is not retried for `ban` windows; the ban doubles each time it fails again. */
  private ban = 0;
  private bannedLevel = -1;
  private banLen: number;

  private pinned = false;

  private readonly o: Required<QualityOptions<T>>;

  constructor(o: Required<QualityOptions<T>>) {
    this.o = o;
    this.level = Math.min(Math.max(0, o.start), o.levels.length - 1);
    this.buf = new Float32Array(o.window);
    this.sorted = new Float32Array(o.window);
    this.banLen = o.upAfter * 4;
  }

  get value(): T {
    return this.o.levels[this.level];
  }

  get count(): number {
    return this.o.levels.length;
  }

  pin(level: number | null): void {
    this.pinned = level !== null;
    if (level !== null) this.level = Math.min(Math.max(0, level), this.count - 1);
    this.n = 0;
    this.calm = 0;
  }

  sample(ms: number): boolean {
    if (this.pinned) return false;
    this.buf[this.n++] = ms;
    if (this.n < this.buf.length) return false;
    this.n = 0;
    if (this.ban > 0) this.ban--;
    this.sorted.set(this.buf);
    this.sorted.sort();
    const med = this.sorted[this.sorted.length >> 1];
    if (med > this.o.targetMs * OVER && this.level < this.o.levels.length - 1) {
      this.banLen = this.bannedLevel === this.level ? Math.min(this.banLen * 2, MAX_BAN) : this.o.upAfter * 4;
      this.bannedLevel = this.level;
      this.ban = this.banLen;
      this.level = Math.min(this.level + (med > this.o.targetMs * FAR ? 2 : 1), this.o.levels.length - 1);
      this.calm = 0;
      return true;
    }
    this.calm = med <= this.o.targetMs * CALM ? this.calm + 1 : 0;
    const next = this.level - 1;
    if (this.calm < this.o.upAfter || next < 0 || (next === this.bannedLevel && this.ban > 0)) return false;
    this.level = next;
    this.calm = 0;
    return true;
  }
}

export function createQuality<T>(o: QualityOptions<T>): Quality<T> {
  return new Governor<T>({ window: 30, upAfter: 4, start: 0, ...o });
}

/** Pixel-ratio ladder for this screen: device ratio (capped at `max`) down to `min`. */
export function pixelLevels(dpr: number, max = 2, min = 0.6): number[] {
  const top = Math.min(dpr, max);
  const out = [top];
  for (const r of [1.5, 1.25, 1, 0.85, 0.7, min]) if (r < top - 0.01 && r >= min) out.push(r);
  return [...new Set(out)];
}

/** One rung of the quality ladder: render scale and a game-defined detail level (0 = full detail). */
export interface Step {
  ratio: number;
  detail: number;
}

/**
 * Ladder for this screen: pixel ratios above 1 go first (dense screens hide them), then from ratio 1 down detail
 * levels and ratios alternate, so neither blur nor missing detail comes all at once.
 */
export function qualityLadder(dpr: number, details = 0, max = 2, min = 0.6): Step[] {
  const ratios = pixelLevels(dpr, max, min);
  const out = ratios.filter((r) => r > 1).map((ratio) => ({ ratio, detail: 0 }));
  const lo = ratios.filter((r) => r <= 1);
  let i = 0;
  let d = 0;
  out.push({ ratio: lo[0], detail: 0 });
  while (i < lo.length - 1 || d < details) {
    if (d < details) out.push({ ratio: lo[i], detail: ++d });
    if (i < lo.length - 1) out.push({ ratio: lo[++i], detail: d });
  }
  return out;
}

export interface PixelRatioTarget {
  setPixelRatio(r: number): void;
}

export interface AutoQualityOptions extends Partial<QualityOptions<Step>> {
  maxRatio?: number;
  /** Number of detail levels below full detail that `detail` understands. */
  details?: number;
  /** Applies a detail level (shadow map size, LOD distances, ...); called at start and on every change. */
  detail?: (level: number) => void;
  /** localStorage key: start at the level the last visit settled on, not at the top (a phone would stutter through
   *  every step again). Saved when adapting changes the level; pins are not saved. */
  remember?: string;
}

/** What the browser says about the device's muscle; absent fields count as strong. */
export interface DeviceHints {
  /** Touch-first device (phone, tablet): thermally limited, drives a dense screen. */
  coarse?: boolean;
  /** Logical cores. */
  cores?: number;
}

export function deviceHints(): DeviceHints {
  return {
    coarse: globalThis.matchMedia?.('(pointer: coarse)').matches,
    cores: globalThis.navigator?.hardwareConcurrency,
  };
}

/** First visit, nothing remembered: start at the step a device like this usually holds, so a phone does not stutter
 *  down from the top. Touch-first → ratio 1; few cores (≤4) → one detail level less; ≤2 cores on desktop → ratio 1. */
export function firstGuess(levels: readonly Step[], details: number, h: DeviceHints): number {
  const weak = h.cores !== undefined && h.cores <= 4;
  if (!h.coarse && !(h.cores !== undefined && h.cores <= 2)) return 0;
  return cheapAs(levels, { ratio: 1, detail: h.coarse && weak ? Math.min(1, details) : 0 });
}

/** The remembered level for a ladder of `count` steps; a ladder of another length (other screen) starts afresh. */
function recall(key: string | undefined, count: number): number | undefined {
  if (!key) return undefined;
  const [n, level] = (storage()?.getItem(key) ?? '').split(':').map(Number);
  return n === count && Number.isInteger(level) ? level : undefined;
}

/** localStorage, or null where reading it throws (sandboxed iframes such as published artifacts). */
function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Wires a Quality ladder to a renderer: call `frame` once per frame with the frame interval in ms. */
export function autoQuality(
  renderer: PixelRatioTarget,
  o: AutoQualityOptions = {},
): {
  quality: Quality<Step>;
  frame(ms: number): void;
  pin(level: number | null): void;
  pinStep(want: Step): void;
} {
  const levels = o.levels ?? qualityLadder(globalThis.devicePixelRatio || 1, o.details, o.maxRatio);
  const start = o.start ?? recall(o.remember, levels.length) ?? firstGuess(levels, o.details ?? 0, deviceHints());
  const quality = createQuality({ targetMs: 1000 / 60, ...o, levels, start });
  let detail = quality.value.detail;
  renderer.setPixelRatio(quality.value.ratio);
  o.detail?.(detail);
  const apply = (): void => {
    renderer.setPixelRatio(quality.value.ratio);
    if (quality.value.detail === detail) return;
    detail = quality.value.detail;
    o.detail?.(detail);
  };
  return {
    quality,
    frame(ms: number): void {
      if (!quality.sample(ms)) return;
      apply();
      if (o.remember) storage()?.setItem(o.remember, `${quality.count}:${quality.level}`);
    },
    /** Holds ladder step `level` (0 = best; quality.count - 1 = cheapest); null resumes adapting. */
    pin(level: number | null): void {
      quality.pin(level);
      apply();
    },
    /** Holds the best ladder step at least as cheap as `want` (ratio ≤, detail ≥): a manual quality preset. */
    pinStep(want: Step): void {
      quality.pin(cheapAs(levels, want));
      apply();
    },
  };
}

/** Index of the first step with ratio ≤ want.ratio and detail ≥ want.detail; the cheapest step if none is. */
export function cheapAs(levels: readonly Step[], want: Step): number {
  const i = levels.findIndex((s) => s.ratio <= want.ratio + 1e-6 && s.detail >= want.detail);
  return i < 0 ? levels.length - 1 : i;
}
