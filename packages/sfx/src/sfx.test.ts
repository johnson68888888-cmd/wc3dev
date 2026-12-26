// Vitest: sound stays silent until toggled on, rate-limits repeats, routes mastering buses, and caps voices by tier.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACK_GAP, type AckVoice } from './ack.ts';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';
import { TIER_LIMIT, VOICE_CAP } from './sfx-data.ts';
import { GAIN_STEPS, PAN_STEPS, type Spot } from './spatial.ts';

type Effect =
  | 'thump'
  | 'twang'
  | 'crack'
  | 'slash'
  | 'hit'
  | 'splat'
  | 'boom'
  | 'frost'
  | 'zap'
  | 'heal'
  | 'build'
  | 'coin'
  | 'crash'
  | 'tickClock'
  | 'slam'
  | 'groan'
  | 'horn'
  | 'alert'
  | 'deny'
  | 'roar';

const EFFECTS: readonly Effect[] = [
  'thump',
  'twang',
  'crack',
  'slash',
  'hit',
  'splat',
  'boom',
  'frost',
  'zap',
  'heal',
  'build',
  'coin',
  'crash',
  'tickClock',
  'slam',
  'groan',
  'horn',
  'alert',
  'deny',
  'roar',
];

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
const sources = (nodes: FakeNode[]): FakeNode[] => nodes.filter(isSource);
const alive = (c: FakeContext, from: number): number =>
  c.nodes.slice(from).filter((n) => isSource(n) && !n.ended).length;

function setup(): { s: Sfx; c: FakeContext; base: number } {
  const s = new Sfx();
  s.toggle();
  const c = FakeContext.last;
  return { s, c, base: c.nodes.length };
}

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

  it.each(EFFECTS)('%s starts and stops 1 baked voice cleanly', (e) => {
    const { s, c } = setup();
    const before = c.nodes.length;
    now += 10_000;
    s[e]();
    const voices = sources(c.nodes.slice(before));
    expect(voices).toHaveLength(1);
    expect(voices[0].started).toBeGreaterThanOrEqual(c.currentTime);
    expect(voices[0].stopped).toBeGreaterThan(voices[0].started);
    expect(voices[0].out).toHaveLength(1);
  });

  it('rate-limits repeats of the same effect', () => {
    const { s, c } = setup();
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

describe('Sfx volumes and mastering', () => {
  it('master scales gain; fx routes into master + courtyard reverb; wind feeds ambient', () => {
    const s = new Sfx();
    s.setVolume('master', 0.5);
    s.setVolume('ambient', 2);
    s.toggle();
    const c = FakeContext.last;
    const [master, , fx, ambient] = c.nodes;
    expect([master.gain.value, fx.gain.value, ambient.gain.value]).toEqual([0.35, 1, 1]);
    expect([fx.out[0], ambient.out[0]]).toEqual([master, master]);
    expect(fx.out.some((n) => (n as FakeNode).kind === 'convolver')).toBe(true);
    s.setVolume('fx', 0.25);
    expect(fx.gain.value).toBe(0.25);
    now += 10_000;
    const before = c.nodes.length;
    s.twang();
    const effects = c.nodes.find((n) => n.out.includes(fx));
    expect(effects).toBeDefined();
    expect(c.nodes.slice(before).some((n) => n.out.includes(effects))).toBe(true);
    expect(c.nodes.some((n) => n.out.includes(ambient))).toBe(true);
  });
});

const V: AckVoice = { hz: 400, glide: 1.1, blips: 3, len: 0.1, wave: 'triangle', cut: 2000 };
describe('Sfx.ack', () => {
  it('bakes distinct select and order buffers into the fx bus and throttles per kind', () => {
    const { s, c } = setup();
    now += 10_000;
    const n = c.nodes.length;
    s.ack('a', V, 'select');
    const sel = sources(c.nodes.slice(n));
    expect(sel).toHaveLength(1);
    const effects = c.nodes.find((x) => x.out.includes(c.nodes[2]));
    expect(effects).toBeDefined();
    expect(c.nodes.slice(n).some((x) => x.out.includes(effects))).toBe(true);
    const m = c.nodes.length;
    now += ACK_GAP - 1;
    s.ack('a', V, 'order');
    expect(c.nodes.length).toBe(m);
    s.ack('b', V, 'select');
    expect(c.nodes.length).toBeGreaterThan(m);
    const k = c.nodes.length;
    now += 1;
    s.ack('a', V, 'order');
    const ord = sources(c.nodes.slice(k));
    expect(ord).toHaveLength(1);
    expect(ord[0].buffer).not.toBe(sel[0].buffer);
  });

  it('mono-chokes an active unit voice over 25 ms when another unit speaks', () => {
    const { s, c } = setup();
    now += 10_000;
    const n0 = c.nodes.length;
    s.ack('a', V, 'select');
    const [srcA] = sources(c.nodes.slice(n0));
    const gainA = srcA.out[0] as FakeNode;
    const origStopA = srcA.stopped;
    // Rate-limited repeat of 'a' must NOT choke 'a'
    now += ACK_GAP - 1;
    s.ack('a', V, 'order');
    expect(srcA.stopped).toBe(origStopA);
    // Switching to unit 'b' fades and stops 'a' cleanly
    s.ack('b', V, 'select');
    expect(srcA.stopped).toBeCloseTo(c.currentTime + 0.03, 5);
    expect(gainA.gain.calls.some(([op, v]) => op === 'lin' && v === 0.0001)).toBe(true);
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

describe('voice cap and tiers', () => {
  it('never exceeds the cap across 500 calls and frees slots as sources end', () => {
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
    for (const n of c.nodes.slice(base)) if (isSource(n)) n.end();
    expect(s.voices).toBe(0);
  });

  it('drops low-priority sounds first: ambient chatter stops at half the cap, crash and horn go on', () => {
    const { s, c, base } = setup();
    for (let i = 0; i < 100; i++) {
      now += 10_000;
      s.groan();
      s.thump();
      s.twang();
    }
    const low = s.voices;
    expect(low).toBe(VOICE_CAP * TIER_LIMIT[0]);
    now += 10_000;
    s.groan();
    expect(s.voices).toBe(low);
    s.alert();
    expect(s.voices).toBe(low + 1);
    now += 10_000;
    s.horn();
    s.crash();
    expect(s.voices).toBe(low + 3);
    expect(alive(c, base)).toBe(s.voices);
  });
});

describe('spatial bucket reuse', () => {
  it('placed sounds reuse per-bucket gain / panner / air-filter; steady state adds only 2 nodes', () => {
    const { s, c } = setup();
    const play = (at?: Spot): number => {
      now += 10_000;
      const from = c.nodes.length;
      if (at) s.at(at, () => s.thump());
      else s.thump();
      for (const n of c.nodes.slice(from)) if (isSource(n)) n.end();
      return c.nodes.length - from;
    };
    const perSound = play();
    const mid = c.nodes.length;
    for (let i = 0; i < 200; i++) play({ pan: ((i * 7) % 21) / 10 - 1, gain: (((i * 13) % 99) + 1) / 100 });
    const buckets = (2 * PAN_STEPS + 1) * GAIN_STEPS;
    const added = c.nodes.slice(mid);
    expect(added.filter((n) => n.kind === 'panner').length).toBeLessThanOrEqual(buckets);
    expect(added.filter((n) => n.kind === 'filter').length).toBeLessThanOrEqual(buckets);
    expect(added.length).toBeLessThanOrEqual(200 * perSound + 3 * buckets);
  });
});

describe('studio music loops', () => {
  const SLICES = {
    'music:calm': [[0, 0.01]],
    'music:battle': [[0.01, 0.01]],
  } as const;

  it('plays seamless looping studio tracks when loaded and crossfades across moods and none', async () => {
    const { s, c } = setup();
    expect(await s.setAtlasData(new ArrayBuffer(256), SLICES)).toBe(true);
    const n0 = c.nodes.length;
    s.setMood('calm', 'none');
    const calmLoops = sources(c.nodes.slice(n0)).filter((n) => n.loop);
    expect(calmLoops).toHaveLength(1);
    expect(calmLoops[0].started).toBe(c.currentTime);
    expect(Number.isNaN(calmLoops[0].stopped)).toBe(true);

    const n1 = c.nodes.length;
    c.currentTime = 5;
    s.setMood('battle', 'none');
    expect(calmLoops[0].stopped).toBeGreaterThan(5);
    const battleLoops = sources(c.nodes.slice(n1)).filter((n) => n.loop);
    expect(battleLoops).toHaveLength(1);
    expect(battleLoops[0].started).toBe(5);

    c.currentTime = 9;
    s.setMood('none', 'none');
    expect(battleLoops[0].stopped).toBeGreaterThan(9);
  });

  it('upgrades an already-active procedural mood to its studio loop once the atlas decodes', async () => {
    const { s, c } = setup();
    s.setMood('calm', 'none');
    const before = c.nodes.length;
    expect(await s.setAtlasData(new ArrayBuffer(256), SLICES)).toBe(true);
    const loops = sources(c.nodes.slice(before)).filter((n) => n.loop);
    expect(loops).toHaveLength(1);
  });
});
