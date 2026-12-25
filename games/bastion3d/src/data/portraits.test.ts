// Vitest: every body the player can select, of any power, has a live portrait.
import { expect, it } from 'vitest';
import { GUARD_KEY } from './hall-posts.ts';
import { HELPERS } from './horde-industry.ts';
import { HOST } from './legion.ts';
import { hasPortrait } from './portraits.ts';
import { UDEF } from './units.ts';

it('frames every soldier, guard, calamity, host and helper', () => {
  const all = [...Object.keys(UDEF), ...Object.values(GUARD_KEY), ...HOST.map((h) => h.id), ...Object.keys(HELPERS)];
  // a coffin has no face: its picture stands
  expect(all.filter((k) => !hasPortrait(k))).toEqual(['blood-coffin']);
});
