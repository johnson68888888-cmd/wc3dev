// Exercise each native gate with small source strings and a private in-memory exception list.
import { expect, test } from 'vitest';
import { compare, serialize } from './native/limits.ts';
import { type Finding, findings } from './native/rules.ts';
import { parse } from './native/source.ts';

const empty = serialize([]);
const sample = (text: string, path = 'src/game.rs'): Finding[] => findings([parse(path, text)]);
const rust = (size: number): string => `//! Step.\nfn advance(q: [i32; 3]) {\n${'    play(q);\n'.repeat(size - 2)}}`;
const gd = (size: number): string => `# Step.\nstatic func advance():\n${' play()\n'.repeat(size - 1)}`;

test.each(['rs', 'gd', 'gdshader', 'gdshaderinc', 'mjs'])('%s has a purpose, 300 lines and width 120', (ext) => {
  const path = `src/sample.${ext}`;
  const marker = ext === 'gd' ? '#' : '//';
  const header = marker.padEnd(120, 'x');
  const full = `${header + '\r\n'.repeat(299)}end`;
  expect(sample(full, path)).toEqual([]);
  expect(sample(`${full}\nnext`, path)).toMatchObject([{ rule: 'file', size: 301 }]);
  expect(sample(`${header}x`, path)).toMatchObject([{ rule: expect.stringMatching(/^w/), size: 121 }]);
  for (const text of ['', marker, 'begin', `\n${header}`, `${ext === 'gd' ? '//' : '#'} wrong`]) {
    expect(sample(text, path)).toMatchObject([{ rule: 'purpose' }]);
  }
});

test.each([
  ['src/game.rs', rust],
  ['client/start.gd', gd],
] as const)('%s counts physical lines and rejects the 51st', (path, render) => {
  expect(sample(render(50), path)).toEqual([]);
  expect(sample(render(51), path)).toMatchObject([{ rule: 'fn.advance', line: 2, size: 51 }]);
});

test('Rust spans ignore strings, lifetimes, nested braces and trait signatures', () => {
  const head = "//! Steps.\ntrait Step { fn run(&self); }\nimpl Step for Game {\nfn run<'a>(\n &'a self,\n) {\n";
  const code = ` let s = r#"// }"#;\n /* } */ if ok { go(); }\n${' step();\n'.repeat(45)}}\n}`;
  expect(sample(head + code)).toMatchObject([{ rule: 'fn.StepforGame.run', line: 4, size: 51 }]);
});

test('GDScript counts multiline signatures and stops before the next member', () => {
  const head = '# Steps.\nclass Game:\n func go(\n  q: int\n ) -> void:\n';
  const code = `${'  play(q)\n'.repeat(48)}\n # Next action.\n func stop(): pass\n`;
  expect(sample(head + code, 'game.gd')).toMatchObject([{ rule: 'fn.go', line: 3, size: 51 }]);
});

test.each([
  ['src/play.rs', '// let a = q;'],
  ['src/play.rs', '/*\n * if alive { tick(); }\n */'],
  ['client/map.gd', '# var x := false'],
  ['client/map.gd', '# print(x)'],
  ['view.gdshader', '// ALBEDO = vec3(0.);'],
  ['view.gdshaderinc', '/* float hot = heat(); */'],
  ['build.mjs', '// const m = new Map();'],
])('disabled statements in %s fail (%s)', (path, text) => {
  expect(sample(text, path).map((h) => h.rule)).toContain('comment');
});

test.each([
  ['clock', 'let t = std::time::SystemTime::now();'],
  ['clock', 'use std::time::Instant as Time;'],
  ['hash', 'let a = HashMap::new(); for x in a.values() {}'],
  ['hash', 'let a = HashSet::new(); for x in &a {}'],
  ['hash', 'let mut a = std::collections::HashSet::new(); a\n.iter().next();'],
  ['engine', 'use godot::prelude::*;'],
  ['engine', 'fn spawn() -> Gd<Node3D> {}'],
  ['engine', 'let value: PackedByteArray;'],
  ['allow', '#![allow(dead_code)]'],
  ['allow', '#[cfg_attr(test, allow(unused))]'],
  ['allow', '#[allow(\n clippy::too_many_arguments,\n dead_code)]\nfn run() {}'],
  ['args.run', '#[allow(clippy::too_many_arguments)]\nfn run() {}'],
])('reject %s in new Rust code (%s)', (rule, text) => {
  const hits = sample(`//! Steps.\n${text}`);
  expect(hits).toMatchObject([{ rule }]);
  expect(compare(hits, empty, false)).toHaveLength(1);
  expect(compare(hits, empty, true)).toHaveLength(1);
});

test('index lookups, membership sets, profiling and bridge types remain legal', () => {
  const near = 'src/space/near.rs';
  expect(sample('//! Index.\nself.ids.get(id)', near)).toEqual([]);
  expect(sample('//! Index.\nfor id in self.ids.keys() {}', near)).toMatchObject([{ rule: 'hash' }]);
  expect(sample('//! Steps.\nlet mut seen = std::collections::HashSet::new(); seen.insert(i);')).toEqual([]);
  expect(sample('//! Timing.\nInstant::now()', 'src/worker/frame.rs')).toEqual([]);
  expect(sample('//! View.\nuse godot::prelude::*;', 'bridge/src/lib.rs')).toEqual([]);
  expect(sample('//! Show the clock.\nlet s = "// run(); SystemTime godot:: HashMap";')).toEqual([]);
  expect(sample('# Show a label.\nvar s := "res://foo# print(x)"', 'game.gd')).toEqual([]);
});

test('a local membership set does not taint a vector with the same name in a different scope', () => {
  const code =
    '//! Sets.\nuse std::collections::HashSet;\nfn remember() { let mut ids = HashSet::new(); ids.insert(1); }';
  expect(sample(`${code}\nfn show(ids: Vec<u32>) { for id in ids {} }`)).toEqual([]);
});

test('an old allowance does not cover another function or another lint', () => {
  const code = '//! Test.\n#[allow(clippy::too_many_arguments)]\nfn work() {}';
  const list = serialize(sample(code));
  for (const next of [code.replace('work', 'other'), code.replace('clippy::too_many_arguments', 'unused')]) {
    expect(compare(sample(next), list, true)).toHaveLength(1);
  }
});

test('no growth, added entries or stale ceilings, even after a line shift', () => {
  const list = serialize(sample(rust(54)));
  const smaller = sample(rust(53));
  expect(compare(sample(rust(54).replace('fn', '\nfn')), list, false)).toEqual([]);
  for (const update of [true, false]) {
    expect(compare(sample(rust(55)), list, update)).toHaveLength(1);
    expect(compare(sample(rust(51).replace('advance', 'other')), list, update).length).toBeGreaterThan(0);
  }
  expect(compare(smaller, list, false)).toHaveLength(1);
  expect(compare(smaller, list, true)).toEqual([]);
  expect(compare(smaller, serialize(smaller), false)).toEqual([]);
  expect(compare([], list, false)).toHaveLength(1);
  expect(compare([], list, true)).toEqual([]);
});

test('each overlong line has a ceiling below the file maximum', () => {
  const wide = (n: number) => 'x'.repeat(n);
  const code = `// Width.\n${wide(150)}\n${wide(124)}`;
  const list = serialize(sample(code));
  expect(compare(sample(`${code}x`), list, true)).toHaveLength(1);
  expect(compare(sample(`${code}\n${wide(121)}`), list, true)).toHaveLength(1);
  expect(compare(sample(code.slice(0, -1)), list, true)).toEqual([]);
  expect(compare(sample(code.replace(wide(150), 'y'.repeat(125))), list, true)).toHaveLength(1);
});

test.each(['rs', 'gd', 'gdshader', 'gdshaderinc', 'mjs'])('%s copies ignore layout and comments', (ext) => {
  const marker = ext === 'gd' ? '#' : '//';
  const block = (n: number) => Array.from({ length: n }, (_, i) => `play(${i})`).join('\n');
  function pair(n: number): Finding[] {
    const code = `${marker} Step.\n${block(n)}`;
    const other = code.replaceAll('play(', '  play ( ').replaceAll(')', `) ${marker} One step.\n`);
    return findings([parse(`a.${ext}`, code), parse(`b.${ext}`, other)]);
  }
  expect(pair(8)).toEqual([]);
  expect(compare(pair(9), empty, false)).toHaveLength(2);
  const list = serialize(pair(10));
  expect(compare(pair(10), list, false)).toEqual([]);
  expect(compare(pair(11), list, true).length).toBeGreaterThan(0);
  expect(compare(pair(9), list, true)).toEqual([]);
  expect(compare(pair(8), list, false).length).toBeGreaterThan(0);
});

test('same-file repetition, imports and different string literals are not copies', () => {
  const imports = "import { a } from 'a';\n".repeat(12);
  const draw = 'draw("a b");\n'.repeat(12);
  const code = `// Draw.\n${imports}${draw}`;
  expect(findings([parse('a.mjs', code), parse('b.mjs', code.replaceAll('a b', 'ab'))])).toEqual([]);
});
