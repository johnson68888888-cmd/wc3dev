// Tests Horde and neutral creature voice key mapping, click-select playback, and battle callout throttling.
import { afterEach, expect, it, vi } from 'vitest';
import { SFX_BODIES } from '../assets/sfx/sfx-bodies.ts';
import { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import { WILD_RANK } from '../data/frontier.ts';
import { GUARD_IDS, GUARD_KEY, GUARD_RANK } from '../data/hall-posts.ts';
import { zombieVoiceKey } from '../data/horde-ack.ts';
import { HOST } from '../data/legion.ts';
import { LORD_RANK } from '../data/lords.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import * as vision from '../world/vision.ts';

// camera.ts pulls in the renderer (needs a DOM): spatial voice playback only reads where it looks
vi.mock('../render/camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 } }));

import { Z, zClear, zSpawn } from '../zombies/zombies.ts';
import { ackZombie, hordeCall, hordeRankCall, hordeVoiceReset } from './horde-voice.ts';
import { replySample, Snd } from './sound.ts';

const VOICE_CASES: readonly [number, number, string][] = [
  [ZTYPE.walker, ZRANK.father, 'father'],
  [ZTYPE.boss, ZRANK.none, 'king'],
  [ZTYPE.walker, ZRANK.champion, 'champion'],
  [ZTYPE.walker, ZRANK.leader, 'leader'],
  [ZTYPE.walker, ZRANK.witch, 'witch'],
  [ZTYPE.walker, ZRANK.elite, 'elite'],
  [ZTYPE.fat, ZRANK.ram, 'ram'],
  [ZTYPE.fat, ZRANK.breaker, 'breaker'],
  [ZTYPE.fat, ZRANK.bloat, 'bloat'],
  [ZTYPE.walker, ZRANK.spitter, 'spitter'],
  [ZTYPE.runner, ZRANK.none, 'runner'],
  [ZTYPE.fat, ZRANK.none, 'fat'],
  [ZTYPE.walker, ZRANK.none, 'walker'],
  [ZTYPE.fat, LORD_RANK.caldera, 'caldera'],
  [ZTYPE.fat, LORD_RANK.stag, 'crown-stag'],
  [ZTYPE.walker, WILD_RANK.wolf, 'wolf'],
  [ZTYPE.fat, WILD_RANK.bear, 'bear'],
  [ZTYPE.fat, WILD_RANK.ogre, 'ogre'],
  [ZTYPE.fat, WILD_RANK.stone, 'stone-warden'],
  [ZTYPE.fat, WILD_RANK.oak, 'tomb-oak'],
  [ZTYPE.walker, WILD_RANK.boar, 'tusk-boar'],
  [ZTYPE.walker, WILD_RANK.spider, 'web-spider'],
  [ZTYPE.walker, WILD_RANK.beetle, 'iron-stag-beetle'],
];

afterEach(() => {
  zClear();
  hordeVoiceReset();
  vi.restoreAllMocks();
});

it('maps every Horde rank, base type, field lord and wildlife rank to a recorded voice', () => {
  for (const [type, rank, expected] of VOICE_CASES) {
    const key = zombieVoiceKey(type, rank);
    expect(key).toBe(expected);
    for (const kind of ['select', 'order'] as const) {
      const clip = replySample(key, kind);
      expect(Object.hasOwn(SFX_BODIES, clip) || Object.hasOwn(SFX_VOICES_EN, clip), clip).toBe(true);
    }
  }
});

it('plays the select voice of a clicked zombie row via Snd.ack', () => {
  const spy = vi.spyOn(Snd, 'ack').mockImplementation(() => {});
  const row = zSpawn(ZTYPE.walker, 0, 0, true, 1);
  Z.rank[row] = ZRANK.witch;
  ackZombie(row);
  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy.mock.calls[0]?.[0]).toBe('witch');
  expect(spy.mock.calls[0]?.[2]).toBe('select');
});

it('uses the current form or legion model even if the packed row previously held somebody else', () => {
  const spy = vi.spyOn(Snd, 'ack').mockImplementation(() => {});
  const i = zSpawn(ZTYPE.fat, 0, 0, true, 1);
  for (const guard of GUARD_IDS) {
    Z.rank[i] = GUARD_RANK[guard];
    ackZombie(i);
    expect(spy.mock.lastCall?.[0], guard).toBe(GUARD_KEY[guard]);
  }
  for (const [k, u] of HOST.entries()) {
    Z.host[i] = k + 1;
    ackZombie(i);
    expect(spy.mock.lastCall?.[0]).toBe(u.id);
  }
});

it('a hidden attacker or a reply in progress suppresses the rank call without spending its interval', () => {
  const spy = vi.spyOn(Snd, 'at').mockImplementation(() => {});
  const view = vi.spyOn(vision, 'inSight').mockReturnValue(false);
  hordeRankCall(ZRANK.leader, 0, 0);
  view.mockReturnValue(true);
  const busy = vi.spyOn(Snd, 'speaking', 'get').mockReturnValue(true);
  hordeRankCall(ZRANK.leader, 0, 0);
  expect(spy).not.toHaveBeenCalled();
  busy.mockReturnValue(false);
  hordeRankCall(ZRANK.leader, 0, 0);
  expect(spy).toHaveBeenCalledTimes(1);
});

it('throttles repeated boss and ranked battle callouts until reset', () => {
  vi.spyOn(vision, 'inSight').mockReturnValue(true);
  const spy = vi.spyOn(Snd, 'ack').mockImplementation(() => {});
  const atSpy = vi.spyOn(Snd, 'at').mockImplementation((_spot, fn) => fn());
  hordeCall('father', 'order', 5000);
  hordeCall('father', 'order', 5000);
  expect(spy).toHaveBeenCalledTimes(1);
  hordeVoiceReset();
  hordeCall('father', 'order', 5000);
  expect(spy).toHaveBeenCalledTimes(2);

  hordeRankCall(ZRANK.leader, 0, 0);
  hordeRankCall(ZRANK.leader, 0, 0);
  hordeRankCall(ZRANK.none, 0, 0);
  expect(atSpy).toHaveBeenCalledTimes(1);
  expect(spy).toHaveBeenCalledTimes(3);
  expect(spy.mock.calls[2]?.[0]).toBe('leader');
  expect(spy.mock.calls[2]?.[2]).toBe('order');
});
