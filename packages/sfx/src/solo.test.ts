// Vitest: a game's own clips play only from a loaded atlas, and a solo group's newest sound cuts the last one off.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeContext } from './fake-audio.ts';
import { Sfx } from './sfx.ts';

beforeEach(() => vi.stubGlobal('AudioContext', FakeContext));
afterEach(() => vi.unstubAllGlobals());

const cue = { gap: 0, tier: 2, vol: 1, jitter: 0, solo: 'boss' } as const;

it('stays silent without the clip, then lets the blow cut the charge', async () => {
  const s = new Sfx();
  s.toggle();
  const c = FakeContext.last;
  const base = c.nodes.length;
  s.playCue('swell', cue);
  expect(c.nodes).toHaveLength(base);
  await s.addAtlasData(new ArrayBuffer(80000), { swell: [[0, 4]], blow: [[4, 4]] });
  s.playCue('swell', cue);
  s.playCue('blow', cue);
  const [swell, blow] = c.nodes.slice(base).filter((n) => n.kind === 'source');
  expect(swell.stopped).toBeLessThan(c.currentTime + 0.1);
  expect(blow.stopped).toBeGreaterThan(c.currentTime + 3);
});

it('cuts only the wind-up, even when another charge starts in the impact tail', async () => {
  const s = new Sfx();
  s.toggle();
  const c = FakeContext.last;
  const base = c.nodes.length;
  await s.addAtlasData(new ArrayBuffer(80000), { swell: [[0, 4]], blow: [[4, 4]] });
  s.playCue('swell', cue);
  s.playCue('blow', { ...cue, ringOut: true });
  s.playCue('swell', cue);
  const [first, impact, next] = c.nodes.slice(base).filter((n) => n.kind === 'source');
  expect(first.stopped).toBeLessThan(c.currentTime + 0.1);
  expect(impact.stopped).toBeGreaterThan(c.currentTime + 3);
  expect(next.stopped).toBeGreaterThan(c.currentTime + 3);
});
