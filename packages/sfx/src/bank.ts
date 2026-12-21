// Multi-variation AudioBuffer bank: supports studio-mixed audio atlases with lazy procedural fallback.
import { rng } from '@wc3dev/core';

/** Sample generator for one variation: fills `data` at `rate` Hz using deterministic `rnd`. */
type BakeFn = (data: Float32Array, rate: number, rnd: () => number, variant: number) => void;

export interface BakeSpec {
  readonly dur: number;
  readonly variants: number;
  readonly seed: number;
  readonly bake: BakeFn;
}

/** One clip range [startSec, durSec] inside a decoded audio atlas buffer. */
export type AtlasSlice = readonly [startSec: number, durSec: number];

/** Maps bank keys (e.g. 'slash', 'boom', 'cast:fire', 'loot:4', 'step:snow', 'ack:hero:select') to clip slices. */
export type SfxAtlas = Readonly<Record<string, readonly AtlasSlice[]>>;

interface Entry {
  readonly bufs: AudioBuffer[];
  last: number;
}

interface AtlasSlot {
  readonly slices: SfxAtlas;
  readonly pending: Promise<ArrayBuffer | null> | null;
  decoding: Promise<AudioBuffer | null> | null;
  applied: boolean;
}

/** Caches AudioBuffer variations per sound key and picks a non-repeating variation on each play. */
export class SfxBank {
  private readonly cache = new Map<string, Entry>();
  private readonly atlases: AtlasSlot[] = [];
  private decoded = false;
  private gen = 0;
  private chain: Promise<boolean> = Promise.resolve(false);

  /** True once a studio sample atlas has finished decoding into the cache. */
  get ready(): boolean {
    return this.decoded;
  }

  private fetchUrl(url: string): Promise<ArrayBuffer | null> | null {
    if (typeof fetch !== 'function' || (typeof location === 'undefined' && !/^https?:|^data:/.test(url))) return null;
    return fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
  }

  private pushAtlas(pending: Promise<ArrayBuffer | null> | null, slices: SfxAtlas, replace: boolean): void {
    if (replace) {
      this.atlases.length = 0;
      this.decoded = false;
      this.gen++;
    }
    this.atlases.push({ slices, pending, decoding: null, applied: false });
  }

  /** Pre-fetches a compressed audio atlas URL; call `attach(ctx)` once AudioContext exists to decode it. */
  setAtlasUrl(url: string, slices: SfxAtlas): void {
    this.pushAtlas(this.fetchUrl(url), slices, true);
  }

  /** Appends an overlay atlas URL whose keys override earlier atlases once decoded (in registration order). */
  addAtlasUrl(url: string, slices: SfxAtlas): void {
    this.pushAtlas(this.fetchUrl(url), slices, false);
  }

  /** Registers raw encoded atlas bytes directly (e.g. inline data for standalone pages). */
  setAtlasBytes(bytes: ArrayBuffer, slices: SfxAtlas): void {
    this.pushAtlas(Promise.resolve(bytes), slices, true);
  }

  /** Appends raw encoded overlay atlas bytes whose keys override earlier atlases once decoded. */
  addAtlasBytes(bytes: ArrayBuffer, slices: SfxAtlas): void {
    this.pushAtlas(Promise.resolve(bytes), slices, false);
  }

  /** Decodes all registered atlases in parallel and slices them into the cache in registration order. */
  attach(c: AudioContext): Promise<boolean> {
    if (this.atlases.length === 0 || typeof c.decodeAudioData !== 'function') {
      return Promise.resolve(this.decoded);
    }
    const gen = this.gen;
    const slots = [...this.atlases];
    for (const slot of slots) {
      if (slot.decoding === null && slot.pending !== null) {
        slot.decoding = slot.pending.then((b) => (b ? c.decodeAudioData(b.slice(0)) : null)).catch(() => null);
      }
    }
    const run = async (): Promise<boolean> => {
      let ok = this.decoded;
      for (const slot of slots) {
        if (gen !== this.gen) return this.decoded;
        if (slot.applied || slot.decoding === null) continue;
        const buf = await slot.decoding;
        if (gen !== this.gen) return this.decoded;
        if (buf) {
          this.loadAtlas(c, buf, slot.slices);
          slot.applied = true;
          ok = true;
        }
      }
      return ok;
    };
    this.chain = this.chain.then(run, run);
    return this.chain;
  }

  /** Slices an already-decoded AudioBuffer into multi-variation stereo/mono cache entries. */
  loadAtlas(c: AudioContext, atlas: AudioBuffer, slices: SfxAtlas): void {
    const rate = atlas.sampleRate;
    const chs = atlas.numberOfChannels;
    for (const [key, ranges] of Object.entries(slices)) {
      const bufs: AudioBuffer[] = [];
      for (const [startSec, durSec] of ranges) {
        const s0 = Math.max(0, Math.min(atlas.length - 1, Math.round(startSec * rate)));
        const len = Math.max(16, Math.min(atlas.length - s0, Math.round(durSec * rate)));
        const clip = c.createBuffer(chs, len, rate);
        for (let ch = 0; ch < chs; ch++) {
          clip.getChannelData(ch).set(atlas.getChannelData(ch).subarray(s0, s0 + len));
        }
        bufs.push(clip);
      }
      if (bufs.length > 0) this.cache.set(key, { bufs, last: -1 });
    }
    this.decoded = true;
  }

  /** Returns a non-repeating buffer only if `key` is already loaded in the cache (does not bake). */
  pickLoaded(key: string): AudioBuffer | null {
    const entry = this.cache.get(key);
    return entry ? this.choose(entry) : null;
  }

  /** Returns one AudioBuffer variation for `key`, synthesizing fallback variants if not preloaded from an atlas. */
  pick(c: AudioContext, key: string, spec: BakeSpec): AudioBuffer {
    let entry = this.cache.get(key);
    if (!entry) {
      const rate = c.sampleRate;
      const len = Math.max(16, Math.round(rate * spec.dur));
      const bufs: AudioBuffer[] = [];
      for (let v = 0; v < spec.variants; v++) {
        const buf = c.createBuffer(1, len, rate);
        const rnd = rng((spec.seed ^ ((v + 1) * 0x9e3779b1)) >>> 0 || 1);
        spec.bake(buf.getChannelData(0), rate, rnd, v);
        bufs.push(buf);
      }
      entry = { bufs, last: -1 };
      this.cache.set(key, entry);
    }
    return this.choose(entry);
  }

  private choose(entry: Entry): AudioBuffer {
    const n = entry.bufs.length;
    if (n === 1) return entry.bufs[0];
    let idx = Math.floor(Math.random() * n);
    if (idx === entry.last) idx = (idx + 1) % n;
    entry.last = idx;
    return entry.bufs[idx];
  }
}
