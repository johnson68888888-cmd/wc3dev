// The language switch reaches every player-facing text: the lexer, and no bare Chinese in game or package code.
import { expect, test } from 'vitest';
import { sourceText } from './source-text.ts';
import { textFiles } from './text-files.ts';

test('the lexer finds t`…` keys and Han text outside them', () => {
  const slot = '$' + '{n}';
  const code = `const a = t\`第${slot}波\`; // 注释\nconst b = '漏掉';\nconst c = <b>{t\`好\`}没包</b>;\nconst r = /^被动/;`;
  const { keys, bare } = sourceText(code);
  expect(keys).toEqual(['第{0}波', '好']);
  expect(bare.map((b) => [b.line, b.text])).toEqual([
    [2, '漏掉'],
    [3, '没包'],
    [4, '/^被动/'],
  ]);
});

test('player-facing Chinese is written as t`…` so the language switch reaches it', () => {
  const bare = textFiles().flatMap((f) => f.bare.map((b) => `${f.file}:${b.line}  ${b.text}`));
  expect(bare).toEqual([]);
});
