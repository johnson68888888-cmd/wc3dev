// Vitest: spatial() maths and Sfx.at() routing (gain + panner per placed sound, skipped when inaudible, cap kept).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';
import { VOICE_CAP } from './sfx-data.ts';
import { GAIN_STEPS, PAN_STEPS, quantize, spatial } from './spatial.ts';

let now = 0;
beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeContext);
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('spatial', () => {
  it('is full and centred at the listener, silent at range, quieter and panned toward the offset side', () => {
    expect(spatial(0, 0, 80)).toEqual({ pan: 0, gain: 1 });
    expect(spatial(80, 0, 80).gain).toBe(0);
    expect(spatial(0, -200, 80).gain).toBe(0);
    const near = spatial(10, 0, 80);
    const far = spatial(40, 30, 80);
    expect(near.gain).toBeGreaterThan(far.gain);
    expect(near.pan).toBeGreaterThan(0);
    expect(spatial(-10, 0, 80).pan).toBe(-near.pan);
    expect(spatial(1000, 0, 80).pan).toBe(1);
  });
});

describe('quantize', () => {
  it('keeps pan within one pan step and distance-domain gain within one gain step of the exact spot', () => {
    const seen = new Set<string>();
    for (let dx = -90; dx <= 90; dx += 3) {
      for (let dz = -90; dz <= 90; dz += 3) {
        const exact = spatial(dx, dz, 80);
        if (exact.gain < 0.01) continue;
        const q = quantize(exact);
        seen.add(q.key);
        expect(Math.abs(q.pan - exact.pan)).toBeLessThanOrEqual(1 / PAN_STEPS);
        expect(Math.abs(Math.sqrt(q.gain) - Math.sqrt(exact.gain))).toBeLessThanOrEqual(1 / GAIN_STEPS);
        expect(q.gain).toBeGreaterThan(0);
      }
    }
    expect(seen.size).toBeLessThanOrEqual((2 * PAN_STEPS + 1) * GAIN_STEPS);
    expect(quantize({ pan: 0, gain: 1 })).toEqual({ key: '0:6', pan: 0, gain: 1 });
  });
});

describe('Sfx.at', () => {
  const setup = () => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    now += 10_000;
    const effects = c.nodes.find((n) => n.out.includes(c.nodes[2]));
    if (!effects) throw Error('missing effects fader');
    return { s, c, fx: effects, base: c.nodes.length };
  };
  const isSource = (n: FakeNode): boolean => n.kind === 'osc' || n.kind === 'source';

  it('routes far sounds through air-absorption lowpass, gain and panner into the fx bus', () => {
    const { s, c, fx, base } = setup();
    s.at({ pan: -0.5, gain: 0.25 }, () => s.thump());
    const added = c.nodes.slice(base);
    const panners = added.filter((n) => n.kind === 'panner');
    expect(panners.length).toBe(1);
    expect(panners[0].pan.value).toBe(-0.5);
    expect(panners[0].out).toEqual([fx]);
    const gains = added.filter((n) => n.out.includes(panners[0]));
    expect(gains.length).toBe(1);
    expect(gains[0].gain.value).toBe(0.25);
    const air = added.filter((n) => n.kind === 'filter' && n.out.includes(gains[0]));
    expect(air.length).toBe(1);
    expect(air[0].type).toBe('lowpass');
    for (const n of added) if (n.kind !== 'panner') expect(n.out).not.toContain(fx);
    expect(added.filter(isSource).length).toBe(1);
  });

  it('does not leave the placement on: the next plain sound goes straight to the effects fader', () => {
    const { s, c, fx, base } = setup();
    s.at({ pan: 1, gain: 0.5 }, () => s.thump());
    now += 10_000;
    const mid = c.nodes.length;
    s.thump();
    const added = c.nodes.slice(mid);
    expect(added.some((n) => n.kind === 'panner')).toBe(false);
    expect(c.nodes.slice(base, mid).some((n) => n.kind === 'panner')).toBe(true);
    expect(added.some((n) => n.out.includes(fx))).toBe(true);
  });

  it('skips inaudible sounds without using their rate limit, and a muted Sfx stays silent', () => {
    const { s, c, base } = setup();
    s.at({ pan: 0, gain: 0 }, () => s.groan());
    expect(c.nodes.length).toBe(base);
    s.groan();
    expect(c.nodes.length).toBeGreaterThan(base);
    const m = new Sfx();
    const n = FakeContext.last.nodes.length;
    m.at({ pan: 0, gain: 1 }, () => m.thump());
    expect(FakeContext.last.nodes.length).toBe(n);
  });
});

describe('Sfx.at voice cap', () => {
  it('keeps the voice cap for placed sounds', () => {
    const s = new Sfx();
    s.toggle();
    for (let i = 0; i < VOICE_CAP; i++) {
      now += 10_000;
      s.at({ pan: 0, gain: 1 }, () => s.thump());
    }
    expect(s.voices).toBeLessThanOrEqual(VOICE_CAP);
    expect(s.voices).toBeGreaterThan(0);
  });
});
