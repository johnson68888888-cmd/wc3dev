// Vitest: every baked SFX buffer is finite, peak-bounded, DC-clean, rotates variants, and dramatic cues duck music.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';

let now = 0;
beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeContext);
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sources = (nodes: FakeNode[]): FakeNode[] => nodes.filter((n) => n.kind === 'osc' || n.kind === 'source');

function assertCleanBuffer(buf: AudioBuffer): void {
  const d = buf.getChannelData(0);
  expect(d.length).toBeGreaterThan(64);
  let sum = 0;
  let sq = 0;
  let peak = 0;
  for (let i = 0; i < d.length; i++) {
    const x = d[i];
    expect(Number.isFinite(x)).toBe(true);
    const a = Math.abs(x);
    if (a > peak) peak = a;
    sum += x;
    sq += x * x;
  }
  expect(peak).toBeGreaterThan(0.1);
  expect(peak).toBeLessThanOrEqual(1);
  expect(Math.sqrt(sq / d.length)).toBeGreaterThan(0.01);
  expect(Math.abs(sum / d.length)).toBeLessThan(0.01);
}

const ALL_CUES: readonly ((s: Sfx) => void)[] = [
  (s) => s.twang(0.3),
  (s) => s.twang(0.9),
  (s) => s.crack(),
  (s) => s.slash(),
  (s) => s.hit(false),
  (s) => s.hit(true),
  (s) => s.splat(false),
  (s) => s.splat(true),
  (s) => s.boom(),
  (s) => s.frost(false),
  (s) => s.frost(true),
  (s) => s.zap(),
  (s) => s.heal(),
  (s) => s.cast('fire'),
  (s) => s.cast('dark'),
  (s) => s.cast('wind'),
  (s) => s.cast('arcane'),
  (s) => s.build(false),
  (s) => s.build(true),
  (s) => s.coin(),
  (s) => s.loot(0),
  (s) => s.loot(2),
  (s) => s.loot(4),
  (s) => s.fanfare('level'),
  (s) => s.fanfare('capture'),
  (s) => s.fanfare('dawn'),
  (s) => s.fanfare('night'),
  (s) => s.fanfare('victory'),
  (s) => s.fanfare('defeat'),
  (s) => s.forge(false),
  (s) => s.forge(true),
  (s) => s.crash(),
  (s) => s.slam(false),
  (s) => s.slam(true),
  (s) => s.tickClock(),
  (s) => s.groan(),
  (s) => s.roar(),
  (s) => s.horn(),
  (s) => s.alert(),
  (s) => s.deny(),
];

describe('baked SFX signal quality', () => {
  it('bakes finite, peak-bounded, DC-clean buffers across all semantic cues and ducks music', () => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    for (const fn of ALL_CUES) {
      now += 10_000;
      const before = c.nodes.length;
      fn(s);
      const voices = sources(c.nodes.slice(before));
      expect(voices).toHaveLength(1);
      assertCleanBuffer(voices[0].buffer as AudioBuffer);
      voices[0].end();
    }
    const musicDuck = c.nodes[8];
    expect(musicDuck.gain.calls.some(([k, v]) => k === 'lin' && v < 0.8)).toBe(true);
  });
});

describe('baked SFX variant rotation', () => {
  it('cycles across baked buffer variants without immediate repeats', () => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    const base = c.nodes.length;
    const seen = new Set<unknown>();
    let prev: unknown;
    for (let i = 0; i < 12; i++) {
      now += 10_000;
      s.thump();
      const src = sources(c.nodes.slice(base)).at(-1) as FakeNode;
      expect(src.buffer).not.toBe(prev);
      prev = src.buffer;
      seen.add(src.buffer);
      src.end();
    }
    expect(seen.size).toBe(4);
  });
});

describe('studio sample atlas loading', () => {
  it('decodes stereo atlas slices, rotates variants, and feeds thunder samples cleanly', async () => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    const ok = await s.setAtlasData(new ArrayBuffer(16_000), {
      slash: [
        [0.05, 0.2],
        [0.4, 0.25],
      ],
      thunder: [[0.8, 0.5]],
    });
    expect(ok).toBe(true);
    expect(s.atlasReady).toBe(true);

    const seen = new Set<unknown>();
    for (let i = 0; i < 4; i++) {
      now += 10_000;
      const before = c.nodes.length;
      s.slash();
      const src = sources(c.nodes.slice(before))[0];
      const buf = src.buffer as AudioBuffer;
      expect(buf.numberOfChannels).toBe(2);
      expect(buf.getChannelData(0)[0]).toBeCloseTo(0.25);
      expect(buf.getChannelData(1)[0]).toBeCloseTo(-0.25);
      seen.add(buf);
      src.end();
    }
    expect(seen.size).toBe(2);

    now += 10_000;
    const beforeThunder = c.nodes.length;
    s.thunder(34);
    const thunderVoices = sources(c.nodes.slice(beforeThunder));
    expect(thunderVoices).toHaveLength(1);
    expect((thunderVoices[0].buffer as AudioBuffer).numberOfChannels).toBe(2);
    expect(thunderVoices[0].started).toBeGreaterThan(c.currentTime);
    expect(Number.isNaN(thunderVoices[0].offset)).toBe(true);
  });
});
