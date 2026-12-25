// Every technique of the legion drives its body: its clock is a real share of the clip and moves it on.
import { expect, test, vi } from 'vitest';
import { HOST } from '../data/legion.ts';
import tracks from '../data/legion-tracks.json';
import type fx from './effects.d.mts';

// the stage opens the renderer; the clocks only want its table of skills
vi.mock('./stage.mjs', () => ({
  bossBook: Object.fromEntries(
    tracks.slice(0, 4).map((u) => [u.id, Object.fromEntries(u.moves.map((m) => [m.key, m.skill]))]),
  ),
}));
const clock = './timing.mjs';
const { castPhase } = (await import(clock)) as Pick<typeof fx, 'castPhase'>;

test('no technique leaves its actor standing still', () => {
  for (const unit of HOST)
    for (const move of unit.moves) {
      const name = `${unit.id} ${move.skill.name}`;
      const seen = Array.from({ length: 21 }, (_, k) => castPhase(move, (move.duration * k) / 20));
      for (const u of seen) expect(u >= 0 && u <= 1, name).toBe(true);
      expect(Math.max(...seen) - Math.min(...seen), name).toBeGreaterThan(0.25);
    }
});
