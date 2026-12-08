// Vitest: the fire crackle bed starts when the level rises above 0, glides with it and stops at 0.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';
import { FIRE_BED } from './sfx-data.ts';

beforeEach(() => vi.stubGlobal('AudioContext', FakeContext));
afterEach(() => vi.unstubAllGlobals());

const loops = (c: FakeContext): FakeNode[] => c.nodes.filter((n) => n.kind === 'source' && n.loop);
const gainOf = (src: FakeNode): FakeNode => (src.out[0] as FakeNode).out[0] as FakeNode;

it('level 0 keeps the bed off; a level starts a looping source whose gain follows it; 0 fades and stops it', () => {
  const s = new Sfx();
  s.toggle();
  const c = FakeContext.last;
  const base = loops(c).length;
  s.setFire(0);
  expect(loops(c).length).toBe(base);
  s.setFire(0.5);
  const bed = loops(c)[base];
  expect(gainOf(bed).gain.calls.at(-1)).toEqual(['lin', 0.5 * FIRE_BED.gain, c.currentTime + FIRE_BED.fade]);
  s.setFire(2);
  expect(gainOf(bed).gain.calls.at(-1)).toEqual(['lin', FIRE_BED.gain, c.currentTime + FIRE_BED.fade]);
  s.setFire(0);
  expect(gainOf(bed).gain.calls.at(-1)).toEqual(['lin', 0, c.currentTime + FIRE_BED.fade]);
  expect(bed.stopped).toBeGreaterThan(c.currentTime + FIRE_BED.fade);
});

it('a level set before sound starts is applied at start', () => {
  const s = new Sfx();
  s.setFire(1);
  s.toggle();
  const c = FakeContext.last;
  expect(loops(c).some((n) => gainOf(n).gain.calls.at(-1)?.[1] === FIRE_BED.gain)).toBe(true);
});
