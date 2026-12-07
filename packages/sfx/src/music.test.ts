// Vitest: music and ambience schedule finite, well-formed notes ahead of time, crossfade moods and stop when muted.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AmbienceKind } from './ambience.ts';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import type { MusicMood } from './music-score.ts';
import { Sfx } from './sfx.ts';

beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeContext);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const sources = (nodes: readonly FakeNode[]): FakeNode[] =>
  nodes.filter((n) => n.kind === 'osc' || n.kind === 'source');

/** Sound on with the given mood; returns the context and its music / ambient buses. */
function start(m: MusicMood, a: AmbienceKind): { s: Sfx; c: FakeContext } {
  const s = new Sfx();
  s.setMood(m, a);
  s.toggle();
  return { s, c: FakeContext.last };
}

/** Advances audio time and the scheduler timer by `sec` seconds in 0.1 s steps, checking each step's new nodes. */
function run(c: FakeContext, sec: number): void {
  for (let i = 0; i < sec * 10; i++) {
    c.currentTime += 0.1;
    const n = c.nodes.length;
    vi.advanceTimersByTime(100);
    expectWellFormed(c.currentTime, c.nodes.slice(n));
  }
}

/** Voices start no earlier than `now` and not much later (scheduled just ahead), stop after they start, and every
 *  automation value is finite. */
function expectWellFormed(now: number, nodes: readonly FakeNode[]): void {
  for (const v of sources(nodes)) {
    expect(v.started).toBeGreaterThanOrEqual(now);
    expect(v.started).toBeLessThan(now + 8);
    expect(v.stopped).toBeGreaterThan(v.started);
  }
  for (const n of nodes)
    for (const p of [n.gain, n.frequency, n.Q, n.detune])
      expect(p.calls.every(([, v, t]) => Number.isFinite(v + t))).toBe(true);
}

describe('Music', () => {
  it.each(['calm', 'dark', 'battle'] as const)('%s: plays notes ahead of time for minutes', (m) => {
    const { c } = start(m, 'none');
    const before = c.nodes.length;
    for (let k = 0; k < 12; k++) {
      const n = c.nodes.length;
      run(c, 10);
      expect(c.nodes.length).toBeGreaterThan(n);
    }
    expect(sources(c.nodes.slice(before)).length).toBeGreaterThan(100);
  });

  it('a mood set while muted waits for sound; none and muting stop scheduling', () => {
    const s = new Sfx();
    s.setMood('calm', 'day');
    s.toggle();
    const c = FakeContext.last;
    run(c, 5);
    s.setMood('none', 'none');
    run(c, 4);
    const n = c.nodes.length;
    run(c, 10);
    expect(c.nodes.length).toBe(n);
    s.setMood('dark', 'night');
    s.toggle();
    const m = c.nodes.length;
    run(c, 10);
    expect(c.nodes.length).toBe(m);
  });

  it('switching mood fades the old style out and the new one in', () => {
    const { s, c } = start('calm', 'day');
    run(c, 3);
    const n = c.nodes.length;
    s.setMood('battle', 'night');
    const ramps = c.nodes
      .slice(0, n)
      .flatMap((x) => x.gain.calls.filter(([k, , t]) => k === 'exp' && t > c.currentTime));
    expect(ramps.some(([, v]) => v === 1)).toBe(true);
    expect(ramps.some(([, v]) => v < 0.001)).toBe(true);
    run(c, 3);
  });

  it('the same moods schedule the same notes (the soundtrack draws from its own seeded stream)', () => {
    const notes = (): number[] => {
      const { c } = start('dark', 'night');
      run(c, 20);
      return sources(c.nodes).map((v) => v.started);
    };
    expect(notes()).toEqual(notes());
  });
});

describe('Ambience', () => {
  it.each(['day', 'night'] as const)('%s: calls keep coming into the ambient bus', (a) => {
    const { c } = start('none', a);
    const n = c.nodes.length;
    run(c, 60);
    const added = c.nodes.slice(n);
    expect(sources(added).length).toBeGreaterThan(10);
    expect(added.some((x) => x.kind === 'panner')).toBe(true);
  });
});
