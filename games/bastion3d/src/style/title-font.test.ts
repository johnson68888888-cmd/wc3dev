// The title face ships as a subset: every Chinese character the game source holds must be in it.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const src = new URL('../', import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, src), 'utf8');

test('the title font covers every Chinese character of the source (else rerun tools/title-font.py)', () => {
  const shipped = new Set(read('assets/fonts/title-chars.txt'));
  const lost = new Set<string>();
  for (const file of readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)))
    for (const char of read(file.replaceAll('\\', '/')).match(/[\u3400-\u9fff]/g) ?? [])
      if (!shipped.has(char)) lost.add(char);
  expect([...lost].join('')).toBe('');
});
