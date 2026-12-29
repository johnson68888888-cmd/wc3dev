// Keep the shipped vocabulary in sync with both clients and exercise actual HUD layout without a display.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { read } from './native/source.ts';

const root = resolve('native/bastion');
const client = join(root, 'client');
const out = join(root, 'out');
const han = /\p{Script=Han}/u;
const paths = (pattern: string) => globSync(pattern, { cwd: root }).map((p) => p.replaceAll('\\', '/'));
const slots = (s: string) => (s.match(/\{\d+\}/g) ?? []).sort();
const joined = (s: string | string[]) => (typeof s === 'string' ? s : s.join(''));

function webTable() {
  const folder = 'games/bastion3d/src/i18n/en';
  const texts: Record<string, string> = JSON.parse(readFileSync(join(folder, 'en.json'), 'utf8'));
  const ids = readFileSync(join(folder, 'ids.ts'), 'utf8');
  for (const [, key, label] of ids.matchAll(/^ {2}(\S+): '(.+)',/gm)) texts[key] = label;
  return texts;
}

function dictionary() {
  const entries = new Map<string, string>();
  for (const file of paths('client/words/en/*.json')) {
    const data = JSON.parse(read(file));
    for (const pair of data) {
      const key = joined(pair[0]);
      const value = joined(pair[1]);
      expect(entries.has(key), `${file} duplicate ${key}`).toBe(false);
      entries.set(key, value);
    }
  }
  return entries;
}

function fields(input: unknown, keys: Set<string>) {
  if (typeof input === 'string' && han.test(input)) keys.add(input);
  if (input && typeof input === 'object') for (const child of Object.values(input)) fields(child, keys);
}

// Quotes also appear in comments. Keep line breaks so source locations remain useful.
const literals = /#[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g;
const raw = new Set(['资源不足', '需要先建造', '请先完成城防扩建', '需要建成兵营', '被动：', '中文', '中央练习场']);
const outside = /\/(?:lab|wild|words|qa)\/|\/qa[^/]*\.gd|_qa\.gd|\/skills\/book\.gd|\/main\.gd/;

function clientKeys(file: string, keys: Set<string>) {
  const text = read(file);
  for (const match of text.matchAll(literals)) {
    const token = match[0];
    if (token.startsWith('#')) continue;
    const value = token.startsWith('"') ? JSON.parse(token) : token.slice(1, -1);
    if (text.slice(match.index - 3, match.index) === 'tr(') keys.add(value);
    else if (han.test(value)) {
      if (file.endsWith('/prefs.gd')) keys.add(value);
      else expect(raw.has(value), `${file} unlocalized ${value}`).toBe(true);
    }
  }
}

function diagnostics(path: string, keys: Set<string>) {
  for (const [literal] of read(path).matchAll(/"(?:[^"\\\n]|\\.)*"/g)) {
    if (!han.test(literal)) continue;
    const value: string = JSON.parse(literal);
    let i = 0;
    keys.add(value.replace(/\{[^}]*\}/g, () => `{${i++}}`));
  }
}

function vocabulary() {
  const keys = new Set<string>();
  for (const file of paths('data/core/*.jsonl')) {
    for (const line of read(file).trim().split('\n')) {
      const row = JSON.parse(line);
      fields(file.endsWith('rules.jsonl') ? row.value : row, keys);
    }
  }
  for (const file of paths('client/**/*.gd')) if (!outside.test(file)) clientKeys(file, keys);
  for (const file of ['client/main.gd', 'bridge/src/land.rs', ...paths('src/**/*.rs')]) {
    if (!/\/(?:lab|wild|qa)\/|tests?\.rs$|\/(?:verify|parity|lab)\.rs$/.test(file)) diagnostics(file, keys);
  }
  return keys;
}

test('client, rules and core messages have exactly one English translation and preserve slots and web names', () => {
  const entries = dictionary();
  const web = webTable();
  const keys = vocabulary();
  expect(
    [...keys].filter((key) => !entries.has(key)),
    'Missing',
  ).toEqual([]);
  expect(
    [...entries.keys()].filter((key) => !keys.has(key)),
    'Unused',
  ).toEqual([]);
  for (const [key, value] of entries) {
    expect(value, key).toMatch(/^[\x20-\x7e\n·×→…—]+$/u);
    expect(slots(value), key).toEqual(slots(key));
    if (Object.hasOwn(web, key)) expect(value, key).toBe(web[key]);
  }
});

// The same campaign, pages and equipment were captured in Chinese before internationalization.
// Since then only the loading page changed: it counts the work that is really done.
const original = 'b2102523839ee94543e55600cc1eb503715e485ac58bdc930a9fe938ecb88fb3';

function checkChinese(pages: Record<string, string[]>) {
  const labels = pages['settings/ui'];
  expect(labels).toEqual(expect.arrayContaining(['语言', '中文', 'English']));
  pages['settings/ui'] = labels.filter((s) => !['语言', '中文', 'English'].includes(s));
  const baseline = Object.fromEntries(
    Object.entries(pages).filter(([name]) => !name.startsWith('extra/') && !name.startsWith('tips/')),
  );
  expect(Object.keys(baseline)).toHaveLength(36);
  expect(createHash('sha256').update(JSON.stringify(baseline)).digest('hex')).toBe(original);
}

function checkEnglish(pages: Record<string, string[]>) {
  expect(pages['settings/ui']).toContain('Language');
  for (const [page, lines] of Object.entries(pages)) {
    for (const line of lines) {
      if (page === 'settings/ui' && line === '中文') continue;
      expect(line, page).not.toMatch(han);
      expect(line, page).not.toMatch(/\{\d+\}/);
    }
  }
  expect(Object.keys(pages).some((k) => k.startsWith('tips/'))).toBe(true);
}

function draw(project: string, lang: string) {
  const snapshot = join(project, `${lang}.json`);
  const args = [
    '--headless',
    '--path',
    project,
    '--log-file',
    join(project, 'run.log'),
    '--quit-after',
    '10',
    '--script',
    'res://words/check.gd',
    '--',
    lang,
    `${join(out, 'data')}/`,
    snapshot,
  ];
  const run = spawnSync('godot_console.exe', args, {
    cwd: project,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30000,
    env: { ...process.env, APPDATA: project, LOCALAPPDATA: project, USERPROFILE: project },
  });
  if (run.error) throw run.error;
  const log = run.stdout + run.stderr;
  expect(run.status, log).toBe(0);
  expect(log).not.toMatch(/ERROR: (?!Failed to read the root certificate store)/);
  expect(log).toContain('failed=0');
  if (lang === 'en') expect(log).toMatch(/Boxes checked: [1-9]\d{3}/);
  const pages: Record<string, string[]> = JSON.parse(readFileSync(snapshot, 'utf8'));
  if (lang === 'en') checkEnglish(pages);
  else checkChinese(pages);
}

const staged = process.platform === 'win32' && existsSync(join(out, 'bastion_native.dll'));
test.skipIf(!staged)(
  'English pages, tooltips and glyphs fit, Chinese pages match the original',
  () => {
    const target = join(root, 'target');
    mkdirSync(target, { recursive: true });
    const project = mkdtempSync(join(target, 'words-'));
    try {
      cpSync(client, project, { recursive: true });
      for (const path of paths('out/*.{gd,gdshader,gdshaderinc}')) {
        const to = join(project, path.slice(4));
        if (!existsSync(to)) cpSync(join(root, path), to);
      }
      for (const name of ['.godot/extension_list.cfg', 'bastion_native.dll', 'bastion.gdextension']) {
        cpSync(join(out, name), join(project, name));
      }
      draw(project, 'en');
      draw(project, 'zh');
    } finally {
      rmSync(project, { recursive: true, force: true });
    }
  },
  70000,
);
