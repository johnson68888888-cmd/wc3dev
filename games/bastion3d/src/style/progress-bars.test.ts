// Progress bars read full when their number says 100%: no eased width that trails the number, and a bar inset from
// its box's edge (left: Npx) ends N px short of the other edge instead of overshooting it.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8');
const rule = (css: string, sel: string): string => {
  const at = css.indexOf(`${sel} {`);
  expect(at, sel).toBeGreaterThanOrEqual(0);
  return css.slice(at, css.indexOf('}', at));
};

test('the loading bar fill has no width transition (loading blocks the main thread, so it would lag the %)', () => {
  expect(rule(read('map-loading.css'), '.wload-bar-fill')).not.toMatch(/transition/);
});

test('inset bars take their fill from --f inside the inset on both sides', () => {
  const group = read('sel-group.css');
  expect(rule(group, '.hpb')).toMatch(/left: 3px;[\s\S]*width: calc\(\(100% - 6px\) \* var\(--f, 0\)\)/);
  expect(rule(group, '& .bar')).toMatch(/left: 2px;[\s\S]*width: calc\(\(100% - 4px\) \* var\(--f, 0\)\)/);
});
