// Vitest: sound stays silent until toggled on, rate-limits repeats, and every effect builds a valid, finite graph.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACK_GAP, type AckVoice } from './ack.ts';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';

const EFFECTS = ['thump', 'twang', 'crash', 'slam', 'groan', 'horn', 'alert', 'deny', 'roar'] as const;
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
