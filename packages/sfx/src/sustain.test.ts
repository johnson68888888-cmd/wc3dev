// Verify late decode, movement, release, voice budget and restart behavior in the actual mixer.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeContext } from './fake-audio.ts';
import { Sfx } from './sfx.ts';

beforeEach(() => vi.stubGlobal('AudioContext', FakeContext));
afterEach(() => vi.unstubAllGlobals());
const left = { pan: -0.4, gain: 0.8 };
const right = { pan: 0.4, gain: 0.24 };

it('keeps one loop at its original phase while it moves and fades it when inaudible', async () => {
  const s = new Sfx();
  s.toggle();
  const c = FakeContext.last;
  const base = c.nodes.length;
  const heard = s.voices;
  s.sustain('gust', left, 2);
  expect(c.nodes.length).toBe(base);
  await s.addAtlasData(new ArrayBuffer(80000), { gust: [[0, 2]] });
  s.sustain('gust', left, 2.25);
  const [src, gain, pan] = c.nodes.slice(base);
  expect(src.offset).toBeCloseTo(0.25);
  expect(src.loop).toBe(true);
  expect(s.voices).toBe(heard + 1);
  c.currentTime += 0.3;
  for (let j = 0; j < 100; j++) s.sustain('gust', right, 2.55);
  expect(c.nodes).toHaveLength(base + 3);
  expect(pan.pan.calls).toEqual([['target', right.pan, c.currentTime]]);
  expect(gain.gain.calls.map((r) => r[1])).toEqual([left.gain, right.gain]);
  s.sustain('gust', { gain: 0, pan: 0 });
  expect(src.stopped).toBeGreaterThan(c.currentTime);
  expect(src.stopped).toBeLessThan(c.currentTime + 0.1);
  src.end();
  expect(s.voices).toBe(heard);
});

it('leaves no spinning sources behind on mute, restart or explicit release', async () => {
  const s = new Sfx();
  s.toggle();
  const c = FakeContext.last;
  await s.addAtlasData(new ArrayBuffer(80000), { gust: [[0, 2]] });
  const base = c.nodes.length;
  s.sustain('gust', left);
  s.toggle();
  expect(c.nodes[base].stopped).toBe(c.currentTime);
  s.sustain('gust', right);
  s.toggle();
  s.sustain('gust', right);
  s.stopSustains();
  s.sustain('gust', left);
  s.sustain('gust', null);
  const loops = c.nodes.slice(base).filter((v) => v.loop);
  expect(loops).toHaveLength(3);
  expect(loops.every((v) => Number.isFinite(v.stopped))).toBe(true);
});
