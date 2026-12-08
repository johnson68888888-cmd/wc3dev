// Vitest: footfalls build a finite graph per surface, are silent while muted and are shed first (tier 0).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';
import { STEP_VOICE, type Surface, TIER_LIMIT, VOICE_CAP } from './sfx-data.ts';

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

describe('Sfx.step', () => {
  const surfaces = Object.keys(STEP_VOICE) as Surface[];
  it.each(surfaces)('%s: finite graph, sources start and stop, silent while muted', (k) => {
    const s = new Sfx();
    s.step(k);
    s.toggle();
    const c = FakeContext.last;
    const n = c.nodes.length;
    now += 10_000;
    s.step(k, 0.5);
    const voices = sources(c.nodes.slice(n));
    expect(voices.length).toBeGreaterThan(0);
    expect(voices.every((v) => v.stopped > v.started && Number.isFinite(v.started))).toBe(true);
    expect(s.voices).toBe(voices.length);
  });

  it('is tier-0 chatter: shed once the voice cap is half full, and rate-limited', () => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    now += 10_000;
    s.step('dirt');
    const n = c.nodes.length;
    now += 5;
    s.step('dirt');
    expect(c.nodes.length).toBe(n);
    for (let i = 0; s.voices < VOICE_CAP * TIER_LIMIT[0] && i < 200; i++) {
      now += 31;
      s.step('dirt');
    }
    const m = c.nodes.length;
    now += 31;
    s.step('dirt');
    expect(c.nodes.length).toBe(m);
  });
});
