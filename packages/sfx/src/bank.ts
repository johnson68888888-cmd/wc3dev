// Multi-variation AudioBuffer bank: supports studio-mixed audio atlases with lazy procedural fallback.
import { rng } from '@wc3dev/core';
import { chance } from './chance.ts';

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
  decoding: Promise<boolean> | null;
  entries: Map<string, Entry> | null;
}

/** Caches AudioBuffer variations per sound key and picks a non-repeating variation on each play. */
export class SfxBank {
  private readonly fallback = new Map<string, Entry>();
  private base: AtlasSlot | null = null;
  private readonly overlays: AtlasSlot[] = [];
  private readonly overlayByUrl = new Map<string, AtlasSlot>();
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

  private setBase(pending: Promise<ArrayBuffer | null> | null, slices: SfxAtlas): void {
    this.base = { slices, pending, decoding: null, entries: null };
    this.overlays.length = 0;
    this.decoded = false;
    this.gen++;
  }

  private pushOverlay(slot: AtlasSlot): void {
    const i = this.overlays.indexOf(slot);
    if (i >= 0) this.overlays.splice(i, 1);
    this.overlays.push(slot);
  }

  /** Pre-fetches a compressed audio atlas URL; call `attach(ctx)` once AudioContext exists to decode it. */
  setAtlasUrl(url: string, slices: SfxAtlas): void {
    this.setBase(this.fetchUrl(url), slices);
  }

  /** Appends an overlay atlas URL whose keys override earlier atlases once decoded (cached per URL for live toggle). */
  addAtlasUrl(url: string, slices: SfxAtlas): void {
    const cached = this.overlayByUrl.get(url);
    if (cached && cached.slices === slices) {
      this.pushOverlay(cached);
      return;
    }
    const slot: AtlasSlot = { slices, pending: this.fetchUrl(url), decoding: null, entries: null };
    this.overlayByUrl.set(url, slot);
    this.pushOverlay(slot);
  }

  /** Registers raw encoded atlas bytes directly (e.g. inline data for standalone pages). */
  setAtlasBytes(bytes: ArrayBuffer, slices: SfxAtlas): void {
    this.setBase(Promise.resolve(bytes), slices);
  }

  /** Appends raw encoded overlay atlas bytes whose keys override earlier atlases once decoded. */
  addAtlasBytes(bytes: ArrayBuffer, slices: SfxAtlas): void {
    this.pushOverlay({ slices, pending: Promise.resolve(bytes), decoding: null, entries: null });
  }

  /** Removes all active overlay atlases immediately so overridden keys revert to the base atlas without re-decoding. */
  clearOverlays(): void {
    this.overlays.length = 0;
  }

  private startDecode(c: AudioContext, slot: AtlasSlot): void {
    if (slot.entries !== null || slot.decoding !== null || slot.pending === null) return;
    slot.decoding = slot.pending
      .then((b) => (b ? c.decodeAudioData(b.slice(0)) : null))
      .then((buf) => {
        if (!buf) return false;
        slot.entries = this.sliceAtlas(c, buf, slot.slices);
        return true;
      })
      .catch(() => false);
  }

  /** Decodes all active atlases in parallel and exposes their sliced clips in registration order. */
  attach(c: AudioContext): Promise<boolean> {
    const slots = this.base ? [this.base, ...this.overlays] : [...this.overlays];
    if (slots.length === 0 || typeof c.decodeAudioData !== 'function') {
      return Promise.resolve(this.decoded);
    }
    const gen = this.gen;
    for (const slot of slots) this.startDecode(c, slot);
    const run = async (): Promise<boolean> => {
      let ok = this.decoded;
      for (const slot of slots) {
        if (gen !== this.gen) return this.decoded;
        if (slot.entries !== null || (slot.decoding !== null && (await slot.decoding))) ok = true;
      }
      if (gen === this.gen && ok) this.decoded = true;
      return ok;
    };
    this.chain = this.chain.then(run, run);
    return this.chain;
  }

  private sliceAtlas(c: AudioContext, atlas: AudioBuffer, slices: SfxAtlas): Map<string, Entry> {
    const map = new Map<string, Entry>();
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
      if (bufs.length > 0) map.set(key, { bufs, last: -1 });
    }
    return map;
  }

  /** Slices an already-decoded AudioBuffer into multi-variation stereo/mono entries on the base atlas. */
  loadAtlas(c: AudioContext, atlas: AudioBuffer, slices: SfxAtlas): void {
    const map = this.sliceAtlas(c, atlas, slices);
    if (this.base?.entries) {
      for (const [k, v] of map) this.base.entries.set(k, v);
    } else {
      this.base = { slices, pending: null, decoding: null, entries: map };
    }
    this.decoded = true;
  }

  /** Wait only for the bank containing the requested key, without consuming a variation. */
  pendingFor(key: string): Promise<boolean> | null {
    for (let i = this.overlays.length - 1; i >= -1; i--) {
      const slot = i < 0 ? this.base : this.overlays[i];
      if (slot && Object.hasOwn(slot.slices, key)) return slot.entries ? null : slot.decoding;
    }
    return null;
  }

  private lookup(key: string): Entry | undefined {
    for (let i = this.overlays.length - 1; i >= 0; i--) {
      const hit = this.overlays[i].entries?.get(key);
      if (hit) return hit;
    }
    return this.base?.entries?.get(key);
  }

  /** Returns a non-repeating buffer only if `key` is already loaded in an active atlas (does not bake). */
  pickLoaded(key: string): AudioBuffer | null {
    const entry = this.lookup(key);
    return entry ? this.choose(entry) : null;
  }

  /** Returns one AudioBuffer variation for `key`, synthesizing fallback variants if not preloaded from an atlas. */
  pick(c: AudioContext, key: string, spec: BakeSpec): AudioBuffer {
    const loaded = this.lookup(key);
    if (loaded) return this.choose(loaded);
    let entry = this.fallback.get(key);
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
      this.fallback.set(key, entry);
    }
    return this.choose(entry);
  }

  private choose(entry: Entry): AudioBuffer {
    const n = entry.bufs.length;
    if (n === 1) return entry.bufs[0];
    let idx = Math.floor(chance() * n);
    if (idx === entry.last) idx = (idx + 1) % n;
    entry.last = idx;
    return entry.bufs[idx];
  }
}
