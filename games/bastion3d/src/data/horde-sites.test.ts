// Vitest: the horde's houses are as tall as what they raise.
import { expect, it } from 'vitest';
import { colonySite } from './horde-sites.ts';
import { HOST } from './legion.ts';

it('no host stands above the roof of its own hall by more than a head', () => {
  const low = HOST.filter((h) => h.site && h.height > (colonySite(h.site)?.h ?? 0) + (h.boss ? 0.1 : 0.25));
  expect(low.map((h) => h.id)).toEqual([]);
});
