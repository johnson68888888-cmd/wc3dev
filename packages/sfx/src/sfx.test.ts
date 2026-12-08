// Vitest: sound stays silent until toggled on, rate-limits repeats, caps live voices by priority, and every effect
// builds a valid, finite graph.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACK_GAP, type AckVoice } from './ack.ts';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';
import { NOISE_SEC, TIER_LIMIT, VOICE_CAP } from './sfx-data.ts';
import { GAIN_STEPS, PAN_STEPS, type Spot } from './spatial.ts';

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

const sources = (nodes: FakeNode[]): FakeNode[] => nodes.filter((n) => n.kind === 'osc' || n.kind === 'source');

describe('Sfx', () => {
  it('is silent until toggled; toggling again mutes the master gain and suspends the context', () => {
    const s = new Sfx();
    for (const e of EFFECTS) s[e]();
    s.toggle();
    const c = FakeContext.last;
    const master = c.nodes[0];
    expect([s.on, master.gain.value, c.state]).toEqual([true, 0.7, 'running']);
    s.toggle();
    expect([s.on, master.gain.value, c.state]).toEqual([false, 0, 'suspended']);
    const n = c.nodes.length;
    s.thump();
    expect(c.nodes.length).toBe(n);
  });

  it.each(EFFECTS)('%s builds a finite graph whose voices all start and stop', (e) => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    const before = c.nodes.length;
    now += 10_000;
    s[e]();
    const added = c.nodes.slice(before);
    const voices = sources(added);
    expect(voices.length).toBeGreaterThan(0);
    for (const v of voices) {
      expect(v.started).toBeGreaterThanOrEqual(c.currentTime);
      expect(v.stopped).toBeGreaterThan(v.started);
      expect(v.out.length).toBe(1);
    }
    for (const n of added)
      for (const p of [n.gain, n.frequency, n.Q])
        expect(p.calls.every(([, v, t]) => Number.isFinite(v + t))).toBe(true);
  });

  it('rate-limits repeats of the same effect', () => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    now = 5000;
    s.groan();
    const n = c.nodes.length;
    now += 100;
    s.groan();
    expect(c.nodes.length).toBe(n);
    now += 1000;
    s.groan();
    expect(c.nodes.length).toBeGreaterThan(n);
  });
});

describe('Sfx volumes', () => {
  it('volumes: master scales the master gain, effects and wind play through their own buses', () => {
    const s = new Sfx();
    s.setVolume('master', 0.5);
    s.setVolume('ambient', 2);
    s.toggle();
    const c = FakeContext.last;
    const [master, , fx, ambient] = c.nodes;
    expect([master.gain.value, fx.gain.value, ambient.gain.value]).toEqual([0.35, 1, 1]);
    expect([fx.out[0], ambient.out[0]]).toEqual([master, master]);
    s.setVolume('fx', 0.25);
    expect(fx.gain.value).toBe(0.25);
    now += 10_000;
    const before = c.nodes.length;
    s.twang();
    expect(c.nodes.slice(before).some((n) => n.out.includes(fx))).toBe(true);
    expect(c.nodes.some((n) => n.out.includes(ambient))).toBe(true);
  });
});

describe('Sfx.ack', () => {
  const V: AckVoice = { hz: 400, glide: 1.1, blips: 3, len: 0.1, wave: 'triangle', cut: 2000 };
  const setup = () => {
    const s = new Sfx();
    s.toggle();
    now += 10_000;
    return { s, c: FakeContext.last };
  };

  it('plays one blip per voice step into the fx bus, and orders sound higher than selections', () => {
    const { s, c } = setup();
    const fx = c.nodes[2];
    const n = c.nodes.length;
    s.ack('a', V, 'select');
    const osc = sources(c.nodes.slice(n));
    expect(osc.length).toBe(V.blips);
    const lp = c.nodes.slice(n).find((x) => x.out.includes(fx));
    expect(lp).toBeDefined();
    now += ACK_GAP;
    const m = c.nodes.length;
    s.ack('a', V, 'order');
    const ord = sources(c.nodes.slice(m));
    expect(ord[0].frequency.calls[0][1]).toBeGreaterThan(osc[0].frequency.calls[0][1]);
  });

  it('drops repeats of one kind inside the throttle window, not other kinds or later ones', () => {
    const { s, c } = setup();
    s.ack('a', V, 'select');
    const n = c.nodes.length;
    now += ACK_GAP - 1;
    s.ack('a', V, 'order');
    expect(c.nodes.length).toBe(n);
    s.ack('b', V, 'select');
    expect(c.nodes.length).toBeGreaterThan(n);
    const m = c.nodes.length;
    now += 1;
    s.ack('a', V, 'order');
    expect(c.nodes.length).toBeGreaterThan(m);
  });

  it('is silent while sound is off', () => {
    const s = new Sfx();
    s.ack('a', V, 'select');
    s.toggle();
    s.toggle();
    now += 10_000;
    const n = FakeContext.last.nodes.length;
    s.ack('a', V, 'select');
    expect(FakeContext.last.nodes.length).toBe(n);
  });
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

  it('placed sounds reuse the per-bucket gain, panner and filter: steady state adds only source / envelope nodes', () => {
    const { s, c } = setup();
    const play = (at?: Spot): number => {
      now += 10_000;
      const from = c.nodes.length;
      if (at) s.at(at, () => s.thump());
      else s.thump();
      for (const n of c.nodes.slice(from)) if (isSource(n)) n.end();
      return c.nodes.length - from;
    };
    play();
    const perSound = play();
    const mid = c.nodes.length;
    for (let i = 0; i < 200; i++) play({ pan: ((i * 7) % 21) / 10 - 1, gain: (((i * 13) % 99) + 1) / 100 });
    const buckets = (2 * PAN_STEPS + 1) * GAIN_STEPS;
    const added = c.nodes.slice(mid);
    expect(added.length).toBeGreaterThan(200 * perSound);
    expect(added.filter((n) => n.kind === 'panner').length).toBeLessThanOrEqual(buckets);
    expect(added.filter((n) => n.kind === 'filter').length).toBeLessThanOrEqual(buckets);
    expect(added.length).toBeLessThanOrEqual(200 * perSound + 3 * buckets);
  });
});
