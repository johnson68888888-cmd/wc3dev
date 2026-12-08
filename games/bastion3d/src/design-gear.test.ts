// DESIGN.md's legendary gear section matches data/legend.ts (names, bases) and the effect texts the game shows.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { GEAR } from './data/affixes.ts';
import { LEGEND, LEGEND_KEYS } from './data/legend.ts';
import { legendText } from './hud/gear-text.ts';

const md = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');

/** Body rows of the first table under the heading that starts with `## heading`. */
function table(heading: string): string[][] {
  const sec = md.split(`\n## ${heading}`)[1]?.split('\n## ')[0] ?? '';
  return sec
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2)
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
}

test('DESIGN.md legend table matches LEGEND and the effect texts', () => {
  const rows = table('传奇装备');
  expect(rows.map((r) => r[0])).toEqual(LEGEND_KEYS.map((k) => LEGEND[k].name));
  for (const k of LEGEND_KEYS) {
    const row = rows.find((r) => r[0] === LEGEND[k].name);
    expect(row).toEqual([LEGEND[k].name, GEAR[LEGEND[k].base].name, legendText(k)]);
  }
});
