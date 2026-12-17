// Every stylesheet that animates is covered by base.css's reduced-motion block or has its own.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const dir = new URL('./', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.css'));
const read = (f: string): string => readFileSync(new URL(f, dir), 'utf8');
const REDUCE = /@media\s*\(prefers-reduced-motion:\s*reduce\)/;

test('base.css has a global reduced-motion block that zeroes animations and transitions', () => {
  const css = read('base.css');
  const block = css.slice(css.search(REDUCE));
  expect(block).toMatch(/animation-duration:\s*0\.01ms/);
  expect(block).toMatch(/animation-iteration-count:\s*1/);
  expect(block).toMatch(/transition-duration:\s*0\.01ms/);
});

test('every stylesheet using animation is covered by base.css or has its own reduced-motion block', () => {
  const baseCovered = REDUCE.test(read('base.css'));
  const uncovered = files.filter((f) => /animation(-name)?\s*:/.test(read(f)) && !baseCovered && !REDUCE.test(read(f)));
  expect(uncovered).toEqual([]);
});

test('the wave banner keeps its fade under reduced motion', () => {
  expect(read('banner.css')).toMatch(/prefers-reduced-motion[\s\S]*animation-name:\s*banner-fade/);
  expect(read('base.css')).toContain(':not(#wave-banner)');
});

test('reduced motion retains stationary autocast segments and suppresses the ready flash', () => {
  for (const f of ['card.css', 'cooldown.css']) {
    const css = read(f);
    expect(css).toMatch(REDUCE);
    expect(css.slice(css.search(REDUCE))).toMatch(/animation:\s*none/);
  }
});
