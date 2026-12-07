// Vitest: sound stays silent until toggled on, rate-limits repeats, and every effect builds a valid, finite graph.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sfx } from './sfx.ts';

/** Records automation calls; exponential ramps to 0 or below throw, as in browsers. */
class FakeParam {
  value = 0;
  readonly calls: [string, number, number][] = [];
  setValueAtTime(v: number, t: number): void {
    this.calls.push(['set', v, t]);
  }
  linearRampToValueAtTime(v: number, t: number): void {
    this.calls.push(['lin', v, t]);
  }
  exponentialRampToValueAtTime(v: number, t: number): void {
    if (!(v > 0)) throw new RangeError(`exponential ramp to ${v}`);
    this.calls.push(['exp', v, t]);
  }
}
class FakeNode {
  readonly out: unknown[] = [];
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
  type = '';
  buffer: unknown = null;
  loop = false;
  curve: Float32Array | null = null;
  started = Number.NaN;
  stopped = Number.NaN;
  readonly kind: string;
  constructor(kind: string) {
    this.kind = kind;
  }
  connect<T>(n: T): T {
    this.out.push(n);
    return n;
  }
  start(t = 0): void {
    this.started = t;
  }
  stop(t = 0): void {
    this.stopped = t;
  }
}
class FakeContext {
  static last: FakeContext;
  readonly nodes: FakeNode[] = [];
  readonly sampleRate = 8000;
  readonly destination = new FakeNode('destination');
  currentTime = 1;
  constructor() {
    FakeContext.last = this;
  }
  private make(kind: string): FakeNode {
    const n = new FakeNode(kind);
    this.nodes.push(n);
    return n;
  }
  createGain = () => this.make('gain');
  createOscillator = () => this.make('osc');
  createBiquadFilter = () => this.make('filter');
  createBufferSource = () => this.make('source');
  createWaveShaper = () => this.make('shaper');
  createDynamicsCompressor = () => this.make('compressor');
  createBuffer = (_ch: number, len: number) => ({ getChannelData: () => new Float32Array(len) });
  state = 'suspended';
  resume = async () => {
    this.state = 'running';
  };
  suspend = async () => {
    this.state = 'suspended';
  };
}

const EFFECTS = ['thump', 'twang', 'crash', 'slam', 'groan', 'horn', 'roar'] as const;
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
