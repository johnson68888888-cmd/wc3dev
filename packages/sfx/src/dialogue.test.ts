// Foreground voices stay legible during a burst and the ambience survives a change of language.
import { afterEach, expect, test, vi } from 'vitest';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';

const line = { tier: 2, vol: 1, jitter: 0, priority: 2, solo: 'ack', gap: 0, duck: [0.45, 1] } as const;
const ordinary = { tier: 1, vol: 0.9, jitter: 0, gap: 0 } as const;
const sources = (c: FakeContext) => c.nodes.filter((n) => n.kind === 'source');
const route = (source: FakeNode) => (source.out[0] as FakeNode).out[0] as FakeNode;
async function start(): Promise<Sfx> {
  vi.stubGlobal('AudioContext', FakeContext);
  const s = new Sfx({ sampledAmbience: true });
  s.toggle();
  await s.setAtlasData(new ArrayBuffer(36000), { speech: [[0, 3.26]], punch: [[3.5, 0.5]] });
  return s;
}
afterEach(() => {
  vi.unstubAllGlobals();
});

test('ignores lower and equal priority acknowledgements until a spoken take finishes', async () => {
  const s = await start();
  const c = FakeContext.last;
  s.playCue('speech', line);
  const [src] = sources(c);
  s.playCue('general', line, 1, 'speech');
  s.playCue('punch', { ...ordinary, solo: 'ack' });
  expect(sources(c)).toHaveLength(1);
  expect(src.stopped).toBeCloseTo(4.28);
  c.currentTime = 4.3;
  s.playCue('punch', { ...ordinary, solo: 'ack' });
  expect(sources(c)).toHaveLength(2);
});

test('an ultimate interrupts a report and ducks attacks', async () => {
  const s = await start();
  const c = FakeContext.last;
  s.playCue('speech', line);
  c.currentTime = 1.5;
  s.playCue('ult', { ...line, priority: 3 }, 1, 'speech');
  s.playCue('punch', ordinary);
  const [report, toll, hit] = sources(c);
  expect(report.stopped).toBeLessThan(1.55);
  expect(toll.stopped).toBeCloseTo(4.78);
  expect(route(hit).out).toContain(route(toll));
  expect(route(hit).gain.calls.at(-2)?.[1]).toBeCloseTo(0.42);
  expect(route(hit).gain.calls.at(-2)?.[2]).toBeCloseTo(toll.stopped);
  expect(route(hit).gain.calls.at(-1)?.[1]).toBe(1);
});

test('a first-frame voice waits for its sample and skips obsolete choices', async () => {
  const s = await start();
  const c = FakeContext.last;
  const loading = s.addAtlasData(new ArrayBuffer(20000), { walk: [[0, 0.35]], voice: [[1, 1.2]] });
  s.playCue('walk', { ...ordinary, solo: 'ack' });
  s.playCue('voice', line);
  s.playCue('punch', { ...ordinary, solo: 'ack' });
  expect(sources(c)).toHaveLength(0);
  await loading;
  expect(sources(c)).toHaveLength(1);
  expect((sources(c)[0].buffer as AudioBuffer).duration).toBeCloseTo(1.2);
});

test('mute before the first decode drops pending speech', async () => {
  const s = await start();
  const c = FakeContext.last;
  const loading = s.addAtlasData(new ArrayBuffer(16000), { intro: [[0, 1.35]] });
  s.playCue('intro', line);
  s.toggle();
  s.toggle();
  await loading;
  expect(sources(c)).toHaveLength(0);
  s.playCue('intro', line);
  expect(sources(c)).toHaveLength(1);
});

test('a late layer fades up, keeps phase when more banks decode and ramps down while muted', async () => {
  const s = await start();
  const c = FakeContext.last;
  s.layers.set('snow', 0.4);
  expect(sources(c)).toHaveLength(0);
  await s.addAtlasData(new ArrayBuffer(4000), { snow: [[0, 0.45]] });
  const [snow] = sources(c);
  expect(snow.loop).toBe(true);
  const gain = (snow.out[0] as FakeNode).gain;
  expect(gain.calls.at(-1)).toEqual(['lin', 0.4, 2.25]);
  await s.addAtlasData(new ArrayBuffer(4000), { alternate: [[0, 0.25]] });
  c.currentTime = 2;
  s.toggle();
  s.layers.set('snow', 0);
  s.toggle();
  expect(sources(c)).toEqual([snow]);
  expect(gain.calls.at(-1)).toEqual(['lin', 0, 3.25]);
});
