// Adaptive render scale: steps the pixel ratio down when frames run over budget, back up when there is headroom.

export interface QualityOptions {
  /** Pixel ratios from best to cheapest. */
  levels: readonly number[];
  /** Frame-time budget, ms (16.7 for 60 fps). */
  targetMs: number;
  /** Frames per measuring window (median of the window decides). */
  window?: number;
  /** Windows in a row with headroom before stepping back up. */
  upAfter?: number;
  start?: number;
}

export interface Quality {
  /** Index into levels (0 = best). */
  readonly level: number;
  /** Current pixel ratio. */
  readonly value: number;
  /** Feed one frame's duration; true when the level changed. No allocation. */
  sample(ms: number): boolean;
}

/** Over budget: median above target × OVER. Calm: median at most target × CALM (vsync caps the frame interval,
 *  so "at the refresh rate" is the only headroom signal; stepping up is a probe that gets banned if it fails). */
const OVER = 1.2;
const CALM = 1.05;
const MAX_BAN = 1000;

class Governor implements Quality {
  level: number;
  private readonly buf: Float32Array;
  private readonly sorted: Float32Array;
  private n = 0;
  private calm = 0;
  /** A level that was too slow is not retried for `ban` windows; the ban doubles each time it fails again. */
  private ban = 0;
  private bannedLevel = -1;
  private banLen: number;

  constructor(private readonly o: Required<QualityOptions>) {
    this.level = Math.min(Math.max(0, o.start), o.levels.length - 1);
    this.buf = new Float32Array(o.window);
    this.sorted = new Float32Array(o.window);
    this.banLen = o.upAfter * 4;
  }

  get value(): number {
    return this.o.levels[this.level] as number;
  }

  sample(ms: number): boolean {
    this.buf[this.n++] = ms;
    if (this.n < this.buf.length) return false;
    this.n = 0;
    if (this.ban > 0) this.ban--;
    this.sorted.set(this.buf);
    this.sorted.sort();
    const med = this.sorted[this.sorted.length >> 1] as number;
    if (med > this.o.targetMs * OVER && this.level < this.o.levels.length - 1) {
      this.banLen = this.bannedLevel === this.level ? Math.min(this.banLen * 2, MAX_BAN) : this.o.upAfter * 4;
      this.bannedLevel = this.level;
      this.ban = this.banLen;
      this.level++;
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

export function createQuality(o: QualityOptions): Quality {
  return new Governor({ window: 30, upAfter: 4, start: 0, ...o });
}

/** Pixel-ratio ladder for this screen: device ratio (capped at `max`) down to `min`. */
export function pixelLevels(dpr: number, max = 2, min = 0.6): number[] {
  const top = Math.min(dpr, max);
  const out = [top];
  for (const r of [1.5, 1.25, 1, 0.85, 0.7, min]) if (r < top - 0.01 && r >= min) out.push(r);
  return [...new Set(out)];
}

export interface PixelRatioTarget {
  setPixelRatio(r: number): void;
}

/** Wires a Quality to a renderer: call the returned function once per frame with the frame interval in ms. */
export function autoPixelRatio(
  renderer: PixelRatioTarget,
  o: Partial<QualityOptions> & { maxRatio?: number } = {},
): { quality: Quality; frame(ms: number): void } {
  const levels = o.levels ?? pixelLevels(globalThis.devicePixelRatio || 1, o.maxRatio);
  const quality = createQuality({ targetMs: 1000 / 60, ...o, levels });
  renderer.setPixelRatio(quality.value);
  return {
    quality,
    frame(ms: number): void {
      if (quality.sample(ms)) renderer.setPixelRatio(quality.value);
    },
  };
}
