// DESIGN.md's table of contents links every design/*.md file once, so the number tests read the whole design.
import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { DESIGN_PARTS } from './design-doc.ts';

test('DESIGN.md links every design/*.md file exactly once', () => {
  const files = readdirSync(new URL('../../design', import.meta.url)).filter((f) => f.endsWith('.md'));
  expect([...DESIGN_PARTS].sort()).toEqual(files.map((f) => `design/${f}`).sort());
});
