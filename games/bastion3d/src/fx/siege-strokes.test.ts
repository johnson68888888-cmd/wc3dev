// Which burst each rank's strike shows, and that nothing is drawn for a strike nobody can see.
import { beforeEach, expect, test, vi } from 'vitest';
import { ZRANK } from '../data/zombies.ts';
import { E } from '../sim/events.ts';

const { add, king, look } = vi.hoisted(() => ({ add: vi.fn(), king: vi.fn(), look: { seen: true } }));
vi.mock('../legion/bursts.mjs', () => ({ default: { add, clear: vi.fn(), step: vi.fn() } }));
vi.mock('../render/in-view.ts', () => ({ inView: () => look.seen }));
vi.mock('../scar/king-scars.ts', () => ({ kingBlow: king, clearKing: vi.fn() }));
vi.mock('../audio/sound-at.ts', () => ({ thumpAt: vi.fn() }));
vi.mock('./fx.ts', () => ({ onFxStep: vi.fn() }));
vi.mock('../scar/stage.ts', () => ({ clearScars: vi.fn() }));
vi.mock('./troop-strikes.ts', () => ({ clearTroopStrikes: vi.fn() }));
vi.mock('./strike-batch.ts', () => ({ flushStrikes: vi.fn() }));
const { burstFx, strikeFx } = await import('./siege-strokes.ts');

beforeEach(() => {
  add.mockClear();
  king.mockClear();
  look.seen = true;
});

test('claws and the ram each leave their own mark, and a blow of the king goes to the king', () => {
  strikeFx(ZRANK.elite, 3, 4, 0.5, 1);
  strikeFx(ZRANK.ram, 5, 6, 0.7, 1);
  strikeFx(E.bossImpact, 7, 8);
  expect(add.mock.calls.map(([kind]) => kind)).toEqual(['rake', 'splinters']);
  expect(king).toHaveBeenCalledWith('slam', 7, 8);
});

test('a burst off the screen is not drawn', () => {
  look.seen = false;
  burstFx('venom', 1, 2, 2.5);
  expect(add).not.toHaveBeenCalled();
});
