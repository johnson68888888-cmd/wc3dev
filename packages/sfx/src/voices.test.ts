// Vitest: Voices.shared builds one filter per (type, freq, q) tuple and returns the same node afterwards.
import { describe, expect, it } from 'vitest';
import { FakeContext } from './fake-audio.ts';
import { Voices } from './voices.ts';

describe('Voices.shared', () => {
  it('creates exactly one filter per distinct tuple over 10000 calls', () => {
    const c = new FakeContext();
    const dest = c.destination as unknown as AudioNode;
    const ctx = c as unknown as AudioContext;
    const v = new Voices();
    const tuples: [BiquadFilterType, number, number?][] = [
      ['lowpass', 800, 1],
      ['lowpass', 800, 0.7],
      ['lowpass', 900],
      ['highpass', 800, 1],
      ['bandpass', 1200, 4],
      ['bandpass', 1200, 2],
    ];
    const first = tuples.map(([t, f, q]) => v.shared(ctx, dest, t, f, q));
    for (let i = 0; i < 10_000; i++) {
      const k = i % tuples.length;
      const [t, f, q] = tuples[k] as [BiquadFilterType, number, number?];
      expect(v.shared(ctx, dest, t, f, q)).toBe(first[k]);
    }
    expect(c.nodes.filter((n) => n.kind === 'filter')).toHaveLength(6);
    expect(new Set(first).size).toBe(6);
    expect(v.shared(ctx, dest, 'lowpass', 900, 1)).toBe(first[2]);
  });
});
