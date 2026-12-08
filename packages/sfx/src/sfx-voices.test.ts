// Vitest: the one-shot voice cap with priority tiers, shared filters, and random noise start points.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';
import { NOISE_SEC, TIER_LIMIT, VOICE_CAP } from './sfx-data.ts';

type Effect = 'thump' | 'twang' | 'crash' | 'slam' | 'groan' | 'horn' | 'alert' | 'deny' | 'roar';
/** Sources one call starts (also the cost it books against the cap). */
const SOURCES: Record<Effect, number> = {
  thump: 2,
  twang: 1,
  crash: 3,
  slam: 4,
  groan: 1,
  horn: 3,
  alert: 2,
  deny: 1,
  roar: 5,
};
const EFFECTS = Object.keys(SOURCES) as Effect[];
let now = 0;
beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeContext);
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const isSource = (n: FakeNode): boolean => n.kind === 'osc' || n.kind === 'source';
/** Sources of one-shots (not the wind bed) that started and have not ended. */
const alive = (c: FakeContext, from: number): number =>
  c.nodes.slice(from).filter((n) => isSource(n) && !n.ended).length;
const setup = () => {
  const s = new Sfx();
  s.toggle();
  const c = FakeContext.last;
  return { s, c, base: c.nodes.length };
};

describe('voice cap', () => {
  it('books exactly the sources each sound starts', () => {
    const { s, c } = setup();
    for (const e of EFFECTS) {
      now += 10_000;
      s[e]();
      now += 10_000;
      const n = c.nodes.length;
      const before = s.voices;
      s[e]();
      const added = c.nodes.slice(n);
      expect([e, added.filter(isSource).length]).toEqual([e, SOURCES[e]]);
      expect([e, s.voices - before]).toEqual([e, SOURCES[e]]);
      for (const x of added.filter(isSource)) x.end();
    }
  });

  it('never has more than the cap alive after 500 calls in one tick', () => {
    const { s, c, base } = setup();
    let peak = 0;
    for (let i = 0; i < 500; i++) {
      now += 10_000;
      s[EFFECTS[i % EFFECTS.length]]();
      peak = Math.max(peak, alive(c, base));
      expect(s.voices).toBe(alive(c, base));
    }
    expect(peak).toBeLessThanOrEqual(VOICE_CAP);
    expect(peak).toBeGreaterThan(VOICE_CAP * TIER_LIMIT[1]);
  });

  it('holds with sounds ending at random, and frees room as sources end', () => {
    const { s, c, base } = setup();
    let seed = 7;
    const rnd = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 500; i++) {
      now += 10_000;
      s[EFFECTS[Math.floor(rnd() * EFFECTS.length)]]();
      for (const n of c.nodes.slice(base)) if (isSource(n) && rnd() < 0.05) n.end();
      expect(alive(c, base)).toBeLessThanOrEqual(VOICE_CAP);
    }
    for (const n of c.nodes.slice(base)) if (isSource(n)) n.end();
    expect(s.voices).toBe(0);
    const n = c.nodes.length;
    now += 10_000;
    s.slam();
    expect(c.nodes.length).toBeGreaterThan(n);
  });
});

describe('voice tiers', () => {
  it('drops low-priority sounds first: ambient chatter stops at half the cap, crash and horn go on', () => {
    const { s, c, base } = setup();
    for (let i = 0; i < 100; i++) {
      now += 10_000;
      s.groan();
      s.thump();
      s.twang();
    }
    const low = s.voices;
    expect(low).toBeLessThanOrEqual(VOICE_CAP * TIER_LIMIT[0]);
    expect(low).toBeGreaterThan(VOICE_CAP * TIER_LIMIT[0] - SOURCES.thump);
    now += 10_000;
    s.groan();
    expect(s.voices).toBe(low);
    s.alert();
    expect(s.voices).toBe(low + SOURCES.alert);
    now += 10_000;
    s.horn();
    s.crash();
    expect(s.voices).toBe(low + SOURCES.alert + SOURCES.horn + SOURCES.crash);
    expect(alive(c, base)).toBe(s.voices);
  });
});

describe('noise and filters', () => {
  it('starts each noise source at a different point inside the buffer', () => {
    const { s, c, base } = setup();
    for (let i = 0; i < 20; i++) {
      now += 10_000;
      s.thump();
      for (const n of c.nodes.slice(base)) if (isSource(n)) n.end();
    }
    const offsets = c.nodes
      .slice(base)
      .filter((n) => n.kind === 'source')
      .map((n) => n.offset);
    expect(offsets.length).toBe(20);
    expect(new Set(offsets).size).toBeGreaterThan(15);
    for (const o of offsets) {
      expect(o).toBeGreaterThanOrEqual(0);
      expect(o).toBeLessThan(NOISE_SEC);
    }
  });

  it('thumps share one low-pass filter that feeds the fx bus', () => {
    const { s, c, base } = setup();
    for (let i = 0; i < 5; i++) {
      now += 10_000;
      s.thump();
      for (const n of c.nodes.slice(base)) if (isSource(n)) n.end();
    }
    const filters = c.nodes.slice(base).filter((n) => n.kind === 'filter');
    expect(filters.length).toBe(1);
    expect(filters[0].out).toEqual([c.nodes[2]]);
  });
});
