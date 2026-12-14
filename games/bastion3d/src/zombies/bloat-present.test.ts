// Presenting E.bloatBurst: the plain or burning recipe plays at the burst point, its shock ring sized by the radius.
import { expect, test, vi } from 'vitest';
import { EVENT_FX } from '../data/event-fx.ts';

const played: unknown[][] = [];
vi.mock('../fx/fx-play.ts', () => ({ play: (...a: unknown[]) => played.push(a) }));

const { E } = await import('../sim/events.ts');
const { PLAY_ON } = await import('../fx/present-play.ts');

const handler = PLAY_ON.find(([k]) => k === E.bloatBurst)?.[1];

test('bloatBurst plays the plain recipe, or the burning one with flames, at the point with the radius as size', () => {
  expect(handler).toBeDefined();
  handler?.(3, 0, 4, 2.5, 0);
  handler?.(5, 0, 6, 2.5, 1);
  expect(played).toEqual([
    [EVENT_FX.bloatBurst, 3, 0, 4, 2.5],
    [EVENT_FX.bloatBurstBurning, 5, 0, 6, 2.5],
  ]);
  expect(EVENT_FX.bloatBurstBurning).toHaveProperty('embers');
  expect(EVENT_FX.bloatBurst).not.toHaveProperty('embers');
});
