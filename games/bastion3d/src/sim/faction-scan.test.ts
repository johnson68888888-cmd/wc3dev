// Rule code names no faction (design/horde-buildings.md 2.4): outside the data tables, the dev tools and each faction's
// own brain (ai/deputy*, ai/horde*, ai/faction-state.ts), no source reads a FACTION id; rules ask sim/faction.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const SRC = fileURLToPath(new URL('..', import.meta.url));
const ALLOWED = [/^data\//, /^dev\//, /^ai\/deputy/, /^ai\/horde/, /^ai\/faction-state\.ts$/, /\.test\.tsx?$/];

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) sources(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(relative(SRC, p).replaceAll('\\', '/'));
  }
  return out;
}

test('no rule code names a faction id', () => {
  const bad = sources(SRC).filter(
    (f) => !ALLOWED.some((r) => r.test(f)) && /\bFACTION\./.test(readFileSync(join(SRC, f), 'utf8')),
  );
  expect(bad).toEqual([]);
});
