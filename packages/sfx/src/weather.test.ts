// Vitest: weather beds start and stop with setWeather; thunder starts after the sound's travel time and obeys the voice
// cap.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeContext, type FakeNode } from './fake-audio.ts';
import { Sfx } from './sfx.ts';
import { THUNDER, VOICE_CAP, WEATHER_BED } from './sfx-data.ts';

let now = 0;
beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeContext);
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const loops = (c: FakeContext): FakeNode[] => c.nodes.filter((n) => n.kind === 'source' && n.loop);

describe('Sfx weather bed', () => {
  it('rain starts a looping bed that fades in; clear fades it out and stops the source', () => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    const base = loops(c).length;
    s.setWeather('rain');
    const bed = loops(c)[base];
    expect(bed.started).toBe(0);
    expect(Number.isNaN(bed.stopped)).toBe(true);
    const g = (bed.out[0] as FakeNode).out[0] as FakeNode;
    expect(g.gain.calls.at(-1)).toEqual(['lin', WEATHER_BED.rain.gain, c.currentTime + WEATHER_BED.rain.fade]);
    s.setWeather('clear');
    expect(bed.stopped).toBeGreaterThan(c.currentTime + WEATHER_BED.rain.fade);
    expect(g.gain.calls.at(-1)).toEqual(['lin', 0, c.currentTime + WEATHER_BED.rain.fade]);
  });

  it('weather set before sound starts is applied at start; snow swells its band; fog is silent', () => {
    const s = new Sfx();
    s.setWeather('snow');
    s.toggle();
    const c = FakeContext.last;
    expect(loops(c).length).toBe(2);
    const bed = loops(c)[1];
    expect((bed.out[0] as FakeNode).frequency.value).toBe(WEATHER_BED.snow.freq);
    s.setWeather('fog');
    expect(bed.stopped).toBeGreaterThan(bed.started);
    s.setWeather('rain');
    expect(loops(c).length).toBe(3);
  });
});

describe('Sfx thunder', () => {
  it('starts after dist / speed, louder and longer when near', () => {
    const s = new Sfx();
    s.toggle();
    const c = FakeContext.last;
    now = 10_000;
    const before = c.nodes.length;
    s.thunder(680);
    const [rumble] = c.nodes.slice(before).filter((n) => n.kind === 'source');
    expect(rumble.started).toBe(c.currentTime + 680 / THUNDER.speed);
    const len = rumble.stopped - rumble.started;
    now += 10_000;
    const mid = c.nodes.length;
    s.thunder(THUNDER.farDist);
    const far = c.nodes.slice(mid).find((n) => n.kind === 'source') as FakeNode;
    expect(far.stopped - far.started).toBeLessThan(len);
  });

  it('is refused when sound is off, rate-limited, and held back by the voice cap', () => {
    const s = new Sfx();
    s.thunder(500);
    s.toggle();
    const c = FakeContext.last;
    s.toggle();
    const n = c.nodes.length;
    s.thunder(500);
    expect(c.nodes.length).toBe(n);
    s.toggle();
    for (let i = 0; i < 12; i++) {
      now += 10_000;
      s.roar();
    }
    now += 10_000;
    s.horn();
    const live = s.voices;
    expect(live).toBe(VOICE_CAP - 1);
    now += 10_000;
    s.thunder(500);
    expect(s.voices).toBe(live);
    for (const v of c.nodes) v.end();
    expect(s.voices).toBe(0);
    s.thunder(500);
    expect(s.voices).toBe(2);
    now += 100;
    s.thunder(500);
    expect(s.voices).toBe(2);
  });
});
