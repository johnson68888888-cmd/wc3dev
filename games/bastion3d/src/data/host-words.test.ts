// The words of the legion's skills are written by hand: every number in them must be one of the skill's own.
import { expect, test } from 'vitest';
import { HOST_AILMENT } from './host-blows.ts';
import { ELITE_PASSIVE } from './host-skills.ts';
import { HOST } from './legion.ts';

/** All numbers inside `o`, as they may be worded: as they are, rounded, as a share and as the share lost or won. */
function numbers(o: unknown): number[] {
  if (typeof o === 'number') return [o, Math.round(o), ...[o, 1 - o, o - 1].map((n) => Math.round(n * 100))];
  return o && typeof o === 'object' ? Object.values(o).flatMap(numbers) : [];
}
const SHARED = numbers([ELITE_PASSIVE, HOST_AILMENT]);

test("each number in a legion skill's words is one of its rules", () => {
  const wrong: string[] = [];
  for (const { moves } of HOST)
    for (const { skill, range, events } of moves) {
      const known = new Set([...SHARED, ...numbers([skill.amount, range, events])]);
      for (const [n] of skill.text?.matchAll(/\d+(\.\d+)?/g) ?? [])
        if (!known.has(Number(n))) wrong.push(`${skill.name} ${n}: ${skill.text}`);
    }
  expect(wrong).toEqual([]);
});
