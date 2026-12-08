// Adaptive quality: steps down when slow, back up after sustained headroom, does not flap.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { autoQuality, cheapAs, createQuality, deviceHints, firstGuess, pixelLevels, qualityLadder } from './quality.ts';

const feed = (q: ReturnType<typeof createQuality<number>>, ms: number, frames: number): number => {
  let changes = 0;
  for (let i = 0; i < frames; i++) if (q.sample(ms)) changes++;
  return changes;
};

describe('quality', () => {
  it('builds a ladder from the device ratio', () => {
    expect(pixelLevels(3)).toEqual([2, 1.5, 1.25, 1, 0.85, 0.7, 0.6]);
    expect(pixelLevels(1)).toEqual([1, 0.85, 0.7, 0.6]);
  });

  it('steps down once per slow window and stops at the cheapest level', () => {
    const q = createQuality({ levels: [2, 1, 0.5], targetMs: 16.7, window: 10 });
    expect(feed(q, 30, 10)).toBe(1);
    expect(q.value).toBe(1);
    feed(q, 30, 100);
    expect(q.value).toBe(0.5);
  });

  it('steps down two levels per window when far over budget', () => {
    const q = createQuality({ levels: [2, 1.5, 1, 0.7], targetMs: 16.7, window: 10 });
    feed(q, 40, 10);
    expect(q.value).toBe(1);
    feed(q, 40, 10);
    expect(q.value).toBe(0.7);
  });

  it('ignores a few spikes (median, not mean)', () => {
    const q = createQuality({ levels: [2, 1], targetMs: 16.7, window: 10 });
    for (let i = 0; i < 10; i++) q.sample(i < 3 ? 100 : 16);
    expect(q.level).toBe(0);
  });

  it('steps back up after sustained headroom, but not straight back into a level that was too slow', () => {
    const q = createQuality({ levels: [2, 1, 0.5], targetMs: 16.7, window: 10, upAfter: 2 });
    feed(q, 30, 20);
    expect(q.value).toBe(0.5);
    feed(q, 8, 20);
    expect(q.value).toBe(0.5);
    feed(q, 8, 200);
    expect(q.value).toBe(2);
  });
});

describe('quality probing', () => {
  it('counts frames at the refresh rate as calm (vsync caps the interval)', () => {
    const q = createQuality({ levels: [2, 1], targetMs: 16.7, window: 10, upAfter: 2 });
    feed(q, 30, 10);
    expect(q.level).toBe(1);
    feed(q, 16.7, 10 * 2 * 4 + 20);
    expect(q.level).toBe(0);
  });

  it('bans a level that fails again for twice as long', () => {
    const q = createQuality({ levels: [2, 1], targetMs: 16.7, window: 10, upAfter: 1 });
    feed(q, 30, 10);
    const upAfter = (): number => {
      let w = 0;
      while (q.level === 1 && w < 100) {
        feed(q, 16.7, 10);
        w++;
      }
      return w;
    };
    const first = upAfter();
    feed(q, 30, 10);
    expect(upAfter()).toBeGreaterThan(first * 1.5);
  });

  it('drives the renderer pixel ratio and the detail level', () => {
    const set: number[] = [];
    const details: number[] = [];
    const levels = [
      { ratio: 1.5, detail: 0 },
      { ratio: 1, detail: 0 },
      { ratio: 1, detail: 1 },
    ];
    const a = autoQuality({ setPixelRatio: (r) => set.push(r) }, { levels, window: 5, detail: (d) => details.push(d) });
    for (let i = 0; i < 10; i++) a.frame(30);
    expect(set).toEqual([1.5, 1, 1]);
    expect(details).toEqual([0, 1]);
  });
});

describe('quality pin', () => {
  it('holds a pinned level whatever the frame times, and adapts again after unpinning', () => {
    const q = createQuality({ levels: [0, 1, 2], targetMs: 16, window: 5, upAfter: 1 });
    expect(q.count).toBe(3);
    q.pin(9);
    expect(q.level).toBe(2);
    expect(feed(q, 5, 50)).toBe(0);
    q.pin(0);
    expect(feed(q, 30, 50)).toBe(0);
    q.pin(null);
    feed(q, 30, 5);
    expect(q.level).toBe(1);
  });

  it('applies a pinned step to the renderer and the detail level at once', () => {
    const details: number[] = [];
    const levels = [
      { ratio: 1.5, detail: 0 },
      { ratio: 1, detail: 1 },
    ];
    let ratio = 0;
    const a = autoQuality({ setPixelRatio: (r) => (ratio = r) }, { levels, detail: (d) => details.push(d) });
    a.pin(a.quality.count - 1);
    expect(ratio).toBe(1);
    expect(details).toEqual([0, 1]);
  });
});

describe('quality ladder', () => {
  it('a preset pins the best step at least as cheap as it, or the cheapest', () => {
    const levels = qualityLadder(2, 2);
    const at = (ratio: number, detail: number): string => {
      const s = levels[cheapAs(levels, { ratio, detail })];
      return `${s.ratio}/${s.detail}`;
    };
    expect([at(2, 0), at(1, 0), at(0.85, 1), at(0.6, 2), at(0.1, 5)]).toEqual([
      '2/0',
      '1/0',
      '0.85/1',
      '0.6/2',
      '0.6/2',
    ]);
    let ratio = 0;
    const a = autoQuality({ setPixelRatio: (r) => (ratio = r) }, { levels });
    a.pinStep({ ratio: 1, detail: 1 });
    expect([ratio, a.quality.value.detail]).toEqual([1, 1]);
  });

  const show = (dpr: number, details: number): string[] =>
    qualityLadder(dpr, details).map((s) => `${s.ratio}/${s.detail}`);

  it('drops high pixel ratios first, then alternates detail and ratio from 1 down', () => {
    expect(show(2, 2)).toEqual(['2/0', '1.5/0', '1.25/0', '1/0', '1/1', '0.85/1', '0.85/2', '0.7/2', '0.6/2']);
  });

  it('without detail levels it is the pixel ratio ladder', () => {
    expect(show(1, 0).map((s) => Number(s.split('/')[0]))).toEqual(pixelLevels(1));
  });

  it('keeps stepping detail when the ratios run out', () => {
    expect(show(0.6, 2)).toEqual(['0.6/0', '0.6/1', '0.6/2']);
  });
});

describe('quality memory', () => {
  afterEach(() => vi.unstubAllGlobals());
  const fakeStorage = (): Map<string, string> => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => m.set(k, v),
    });
    return m;
  };
  const levels = [1.5, 1, 0.7].map((ratio) => ({ ratio, detail: 0 }));
  const noop = { setPixelRatio: (): void => {} };

  it('starts where the last visit settled, saving only levels that adapting chose', () => {
    const m = fakeStorage();
    const a = autoQuality(noop, { levels, window: 5, remember: 'q' });
    a.pin(2);
    a.pin(0);
    expect(m.size).toBe(0);
    a.pin(null);
    for (let i = 0; i < 5; i++) a.frame(30);
    expect(m.get('q')).toBe('3:1');
    expect(autoQuality(noop, { levels, remember: 'q' }).quality.level).toBe(1);
  });

  it('ignores a level saved for a ladder of another length', () => {
    fakeStorage().set('q', '5:4');
    expect(autoQuality(noop, { levels, remember: 'q' }).quality.level).toBe(0);
  });

  it('works without storage (a sandboxed iframe throws on access)', () => {
    vi.stubGlobal('localStorage', undefined);
    const a = autoQuality(noop, { levels, window: 5, remember: 'q' });
    for (let i = 0; i < 5; i++) a.frame(30);
    expect(a.quality.level).toBe(1);
  });
});

describe('quality first guess', () => {
  afterEach(() => vi.unstubAllGlobals());
  const ladder = qualityLadder(2, 2);
  const at = (h: Parameters<typeof firstGuess>[2], d = 2) => ladder[firstGuess(ladder, d, h)];

  it('starts at the top when the device says nothing or is strong', () => {
    expect(firstGuess(ladder, 2, {})).toBe(0);
    expect(firstGuess(ladder, 2, { coarse: false, cores: 8 })).toBe(0);
  });

  it('starts a touch-first device at ratio 1', () => {
    expect(at({ coarse: true, cores: 8 })).toEqual({ ratio: 1, detail: 0 });
  });

  it('starts a weak touch device one detail level down', () => {
    expect(at({ coarse: true, cores: 4 })).toEqual({ ratio: 1, detail: 1 });
    expect(at({ coarse: true, cores: 4 }, 0)).toEqual({ ratio: 1, detail: 0 });
  });

  it('starts a 2-core desktop at ratio 1', () => {
    expect(at({ coarse: false, cores: 2 })).toEqual({ ratio: 1, detail: 0 });
  });

  it('autoQuality uses the hints only when nothing is remembered or given', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal('navigator', { hardwareConcurrency: 8 });
    expect(deviceHints()).toEqual({ coarse: true, cores: 8 });
    const levels = qualityLadder(2, 2);
    const noop = { setPixelRatio: (): void => {} };
    expect(autoQuality(noop, { levels, details: 2 }).quality.value).toEqual({ ratio: 1, detail: 0 });
    expect(autoQuality(noop, { levels, details: 2, start: 0 }).quality.level).toBe(0);
  });
});
