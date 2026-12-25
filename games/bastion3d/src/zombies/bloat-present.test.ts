// Presenting E.bloatBurst: the plain or burning recipe plays at the burst point, its shock ring sized by the radius.
import { expect, test, vi } from 'vitest';
import { EVENT_FX } from '../data/event-fx.ts';
import { ZRANK } from '../data/zombies.ts';

const strokes = vi.fn();
const bursts = vi.fn();
vi.mock('../fx/siege-strokes.ts', () => ({ strikeFx: strokes, burstFx: bursts }));
vi.mock('../fx/blood-view.ts', () => ({ acidMark: vi.fn() }));
const rankCalls = vi.fn();
vi.mock('../audio/horde-voice.ts', () => ({ hordeRankCall: rankCalls }));
const played: unknown[][] = [];
vi.mock('../fx/fx-play.ts', () => ({ play: (...a: unknown[]) => played.push(a) }));

const { E } = await import('../sim/events.ts');
const { PLAY_ON } = await import('../fx/present-play.ts');

const handler = PLAY_ON.find(([k]) => k === E.bloatBurst)?.[1];

test('bloatBurst plays the plain recipe, or the burning one with flames, at the point with the radius as size', () => {
  expect(handler).toBeDefined();
  handler?.(3, 0, 4, 2.5, 0);
  handler?.(5, 0, 6, 2.5, 1);
  handler?.(7, 0, 8, 2.5, 2);
  expect(played).toEqual([
    [EVENT_FX.bloatBurst, 3, 0, 4, 2.5],
    [EVENT_FX.bloatBurstBurning, 5, 0, 6, 2.5],
    [EVENT_FX.breakerBurst, 7, 0, 8, 2.5],
  ]);
  expect(EVENT_FX.bloatBurstBurning).toHaveProperty('embers');
  expect(EVENT_FX.bloatBurst).not.toHaveProperty('embers');
  expect(bursts.mock.calls.map(([kind]) => kind)).toEqual(['venom', 'fireVenom', 'rubble']);
});

test('the rank effect keeps position, facing and actor scale in the proper slots', () => {
  const strike = PLAY_ON.find(([k]) => k === E.rankStrike)?.[1];
  strike?.(11, 0.3, -2, 1.8, ZRANK.champion);
  expect(strokes).toHaveBeenCalledWith(ZRANK.champion, 11, -2, 0.3, 1.8);
  expect(rankCalls).toHaveBeenCalledWith(ZRANK.champion, 11, -2);
});
