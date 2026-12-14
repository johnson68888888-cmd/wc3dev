// Vitest: the packed armour detail map (steel / cloth / leather / runes from the art set) stays a small WebP.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps the armour detail map a WebP under 64 KB', () => {
  const b = readFileSync(new URL('../assets/textures/armor-detail.webp', import.meta.url));
  expect(b.subarray(0, 4).toString()).toBe('RIFF');
  expect(b.subarray(8, 12).toString()).toBe('WEBP');
  expect(b.length).toBeLessThan(64 * 1024);
});
