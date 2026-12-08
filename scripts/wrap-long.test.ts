// wrap-long: over-120 comments and Markdown are re-flowed; code, strings, fences and tables are left alone.
import { expect, test } from 'vitest';
import { lintedFiles, overlong, pendingWraps, wrapLong } from './wrap-long.ts';

const words = (n: number): string => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
const fits = (text: string): boolean => text.split('\n').every((l) => l.length <= 120);

test('a long // comment is wrapped at word boundaries with indent and prefix kept', () => {
  const out = wrapLong(`function f() {\n  // ${words(40)}\n  return 1;\n}\n`, 'ts');
  const lines = out.split('\n');
  expect(fits(out)).toBe(true);
  expect(lines.slice(1, -3).every((l) => l.startsWith('  // word'))).toBe(true);
  expect(lines.at(-3)).toBe('  return 1;');
  expect(out.replace(/\n\s*\/\/ /g, ' ')).toContain(words(40));
});

test('overflow of a long // comment joins the next comment line of the same paragraph', () => {
  const out = wrapLong(`// ${words(25)}\n// tail line\n`, 'ts');
  expect(out.trimEnd().split('\n')).toHaveLength(2);
  expect(out.endsWith('word24 tail line\n')).toBe(true);
});

test('a long JSDoc line keeps the star prefix; a one-line block comment becomes a block', () => {
  const doc = wrapLong(`/**\n * ${words(40)}\n * @param x kept\n */\n`, 'ts');
  expect(fits(doc)).toBe(true);
  expect(
    doc
      .split('\n')
      .slice(1, -3)
      .every((l) => l.startsWith(' * word')),
  ).toBe(true);
  expect(doc).toContain(' * @param x kept\n */');
  const one = wrapLong(`/** ${words(40)} */\n`, 'ts');
  expect(fits(one)).toBe(true);
  expect(one.startsWith('/**\n * word0')).toBe(true);
  expect(one.trimEnd().endsWith('\n */')).toBe(true);
});

test('a Markdown paragraph and a list item are re-flowed, the list indent kept', () => {
  const para = wrapLong(`${words(40)}\n\nnext\n`, 'md');
  expect(fits(para)).toBe(true);
  expect(para.endsWith('\n\nnext\n')).toBe(true);
  const item = wrapLong(`- ${words(40)}\n- second\n`, 'md');
  const lines = item.trimEnd().split('\n');
  expect(fits(item)).toBe(true);
  expect(lines.slice(1, -1).every((l) => l.startsWith('  word'))).toBe(true);
  expect(lines.at(-1)).toBe('- second');
});

test('Chinese text without spaces wraps between characters, not before closing punctuation', () => {
  const out = wrapLong(`${'中'.repeat(119)}，结尾\n`, 'md');
  expect(fits(out)).toBe(true);
  expect(out.split('\n')[1].startsWith('，')).toBe(false);
  expect(out.replace('\n', '')).toBe(`${'中'.repeat(119)}，结尾\n`);
});

test('code fences, table rows, long strings, headings and unbreakable URLs stay unchanged', () => {
  const fence = `\`\`\`\n${words(40)}\n\`\`\`\n\n`;
  const md = `${fence}| ${words(40)} |\n\n# ${words(40)}\n\nhttps://example.com/${'a'.repeat(130)}\n`;
  expect(wrapLong(md, 'md')).toBe(md);
  const ts = `const s = '${words(40)}';\nconst t = \`${words(40)}\`;\n`;
  expect(wrapLong(ts, 'ts')).toBe(ts);
  expect(overlong(ts)).toEqual([1, 2]);
  expect(overlong(`| ${words(40)} |`)).toEqual([]);
});

test('wrapping is idempotent', () => {
  const once = wrapLong(`// ${words(60)}\n\n/** ${words(30)} */\n`, 'ts');
  expect(wrapLong(once, 'ts')).toBe(once);
  const md = wrapLong(`- ${words(60)}\n  continued\n`, 'md');
  expect(wrapLong(md, 'md')).toBe(md);
});

test('the tracked tree has nothing for npm run fix to wrap (read-only check)', () => {
  expect(pendingWraps(lintedFiles())).toEqual([]);
});

test('pendingWraps reports file:line of wrappable lines without writing', () => {
  const files: Record<string, string> = { 'a.ts': `// ${words(40)}\n`, 'b.ts': '// short\n' };
  expect(pendingWraps(Object.keys(files), (f) => files[f])).toEqual(['a.ts:1']);
});

test('a long // line inside a multi-line template literal is left alone and still reported', () => {
  const words = Array.from({ length: 30 }, (_, i) => `word${i}`).join(' ');
  const src = `const s = \`\n// ${words}\n\`;\n// ${words}\n`;
  const out = wrapLong(src, 'ts');
  expect(out.split('\n').slice(0, 3).join('\n')).toBe(src.split('\n').slice(0, 3).join('\n'));
  expect(out.split('\n')[3].length).toBeLessThan(121);
  expect(overlong(src)).toEqual([2, 4]);
});
