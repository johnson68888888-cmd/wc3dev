// DESIGN.md's legendary gear and set sections match data/legend.ts and data/sets.ts, and the texts the game shows.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { GEAR } from './data/affixes.ts';
import { LEGEND, LEGEND_KEYS } from './data/legend.ts';
import { SET_DROP, SET_KEYS, SETS } from './data/sets.ts';
import { pctOf } from './hud/describe.ts';
import { legendText, setText } from './hud/gear-text.ts';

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

test('DESIGN.md set table and drop odds match SETS / SET_DROP and the bonus texts', () => {
  const rows = table('套装');
  expect(rows).toEqual(
    SET_KEYS.map((k) => [SETS[k].name, SETS[k].pieces.map((p) => p.name).join('、'), ...setText(k)]),
  );
  const C = SET_DROP.chance;
  expect(md).toContain(`营地首领（${pctOf(C.chief)}）、腐化巨尸（${pctOf(C.midBoss)}）和尸王（${pctOf(C.king)}）`);
});
