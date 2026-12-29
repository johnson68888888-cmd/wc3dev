// npm run fix step: re-flows over-120-character comment and Markdown lines (Biome wraps code, not these); code and
// strings are left alone and reported as file:line.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export const WIDTH = 120;
const SOURCE = /\.(ts|tsx|mjs|js|css)$/;

/** One line seen as `first` prefix + wrappable `text`; `rest` prefixes the continuation lines. */
type Desc = { first: string; rest: string; text: string; cont: boolean };
type Classify = (lines: string[]) => (Desc | null)[];

const CJK = '\\u3000-\\u9fff\\uff00-\\uffef';
const TOKEN = new RegExp(`\`[^\`]*\`|[${CJK}]|[^\\s\`${CJK}]+|\``, 'gy');
const CJK_CHAR = new RegExp(`[${CJK}]`);
const NO_START = /^[，。、；：！？）」』】》〉”’…,.;:!?)\]]/;
const NO_END = /[（「『【《〈“‘([]$/;
const MARKER_ONLY = /^([-+*#>]|\d+[.)])$/;
const LIST = /^((?:[-*+]|\d+[.)])\s+)(\S.*)$/;

type Token = { s: string; sp: string };

function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let sp = '';
  for (let i = 0; i < text.length; ) {
    if (/\s/.test(text[i])) {
      sp += text[i++];
      continue;
    }
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(text);
    const s = m ? m[0] : text[i];
    out.push({ s, sp });
    sp = '';
    i += s.length;
  }
  return out;
}

/** May a line break go between `prev` and `next`? Spaces and CJK boundaries, minus kinsoku and block-marker starts. */
function canBreak(prev: Token, next: Token): boolean {
  if (NO_START.test(next.s) || NO_END.test(prev.s) || MARKER_ONLY.test(next.s)) return false;
  return next.sp !== '' || CJK_CHAR.test(prev.s.at(-1) as string) || CJK_CHAR.test(next.s[0]);
}

/** Greedy fill; a token that cannot break stays on an over-long line. Returns the lines' text without prefixes. */
function wrapText(first: string, rest: string, text: string): string[] {
  const toks = tokenize(text);
  const lines: string[] = [];
  let cur = '';
  let prev: Token | undefined;
  for (const t of toks) {
    const prefix = lines.length === 0 ? first : rest;
    const piece = (cur === '' ? '' : t.sp) + t.s;
    if (prev && cur !== '' && prefix.length + cur.length + piece.length > WIDTH && canBreak(prev, t)) {
      lines.push(cur);
      cur = t.s;
    } else cur += piece;
    prev = t;
  }
  lines.push(cur);
  return lines;
}

function join(a: string, b: string): string {
  return CJK_CHAR.test(a.at(-1) as string) || CJK_CHAR.test(b[0]) ? a + b : `${a} ${b}`;
}

/** Re-flows long lines; the short tail of a wrapped line is pulled into the next line of the same paragraph. */
function reflow(lines: string[], descs: (Desc | null)[]): string[] {
  const out: string[] = [];
  let pending: { rest: string; text: string } | null = null;
  for (const [i, line] of lines.entries()) {
    let d: Desc | null = descs[i];
    if (pending && d?.cont && d.first === pending.rest) {
      d = { ...d, text: join(pending.text, d.text) };
    } else if (pending) out.push(pending.rest + pending.text);
    pending = null;
    const merged: string = d ? d.first + d.text : line;
    const pieces: string[] = d && merged.length > WIDTH ? wrapText(d.first, d.rest, d.text) : [];
    if (!d || pieces.length < 2) {
      out.push(merged);
      continue;
    }
    out.push(d.first + pieces[0], ...pieces.slice(1, -1).map((p) => d.rest + p));
    pending = { rest: d.rest, text: pieces[pieces.length - 1] };
  }
  if (pending) out.push(pending.rest + pending.text);
  return out;
}

function listSplit(prefix: string, text: string): Desc {
  const m = LIST.exec(text);
  if (m) return { first: prefix + m[1], rest: prefix + ' '.repeat(m[1].length), text: m[2], cont: false };
  return { first: prefix, rest: prefix, text, cont: !text.startsWith('@') };
}

const DIRECTIVE = /^(@ts-|biome-ignore|eslint|prettier|#|\/|vitest-)/;

/** Code files: `//` lines and block-comment bodies; one-line block comments are expanded before this runs. */
function codeLine(line: string, inBlock: boolean, slashes: boolean): Desc | null {
  if (inBlock) {
    const m = /^(\s*\*\s+)(\S.*)$/.exec(line);
    return m && !line.includes('*/') ? listSplit(m[1], m[2]) : null;
  }
  if (slashes) {
    const m = /^(\s*\/\/\s+)(\S.*)$/.exec(line);
    if (m) return DIRECTIVE.test(m[2]) ? null : listSplit(m[1], m[2]);
  }
  const m = /^(\s*)\/\*\*?\s+(\S.*)$/.exec(line);
  if (!m || line.includes('*/') || DIRECTIVE.test(m[2])) return null;
  return { first: line.slice(0, line.length - m[2].length), rest: `${m[1]} * `, text: m[2], cont: false };
}

const oddBackticks = (line: string): boolean => (line.replace(/\\./g, '').match(/`/g)?.length ?? 0) % 2 === 1;

const classifyCode =
  (slashes: boolean): Classify =>
  (lines) => {
    let inBlock = false;
    let inTemplate = false;
    return lines.map((line) => {
      if (inTemplate || (!inBlock && !/^\s*(\/\/|\/\*)/.test(line))) {
        // Code or template-literal content: never a comment, only the backtick parity matters.
        if (oddBackticks(line)) inTemplate = !inTemplate;
        return null;
      }
      const d = codeLine(line, inBlock, slashes);
      if (inBlock) inBlock = !line.includes('*/');
      else if (/^\s*\/\*/.test(line)) inBlock = !line.includes('*/', line.indexOf('/*') + 2);
      return d;
    });
  };

function expandOneLine(lines: string[]): string[] {
  return lines.flatMap((line) => {
    const m = line.length > WIDTH ? /^(\s*)\/\*\*?\s+(\S.*?)\s*\*\/$/.exec(line) : null;
    return m && !DIRECTIVE.test(m[2]) ? [`${m[1]}/**`, `${m[1]} * ${m[2]}`, `${m[1]} */`] : [line];
  });
}

const FENCE = /^\s*(```|~~~)/;
const NOT_PROSE = /^\s*(\||<|#{1,6}\s|(?:[-*_]\s*){3,}$)/;

/**
 * Markdown line outside fences: paragraphs, list items and block quotes; tables, headings, HTML and hard breaks skip.
 */
function markdownLine(line: string, inList: boolean): Desc | null {
  if (line.trim() === '' || NOT_PROSE.test(line) || / {2}$|\\$/.test(line)) return null;
  const quote = /^(\s*(?:>\s?)+)(\S.*)$/.exec(line);
  if (quote) return { first: quote[1], rest: quote[1], text: quote[2], cont: true };
  const indent = (/^\s*/.exec(line) as RegExpExecArray)[0];
  const body = line.slice(indent.length);
  if (LIST.test(body)) return listSplit(indent, body);
  return indent.length >= 4 && !inList ? null : { first: indent, rest: indent, text: body, cont: true };
}

const classifyMarkdown: Classify = (lines) => {
  let fenced = false;
  let inList = false;
  return lines.map((line) => {
    if (FENCE.test(line)) fenced = !fenced;
    if (fenced || FENCE.test(line)) return null;
    inList = line.trim() === '' ? false : inList || LIST.test(line.trimStart());
    return markdownLine(line, inList);
  });
};

/** `kind` is the file extension without the dot. */
export function wrapLong(text: string, kind: string): string {
  const classify = kind === 'md' ? classifyMarkdown : classifyCode(kind !== 'css');
  const lines = kind === 'md' ? text.split('\n') : expandOneLine(text.split('\n'));
  return reflow(lines, classify(lines)).join('\n');
}

/** 1-based numbers of lines over the limit; table rows (leading `|`) are exempt. */
export function overlong(text: string): number[] {
  return text.split('\n').flatMap((l, i) => (l.length > WIDTH && !l.startsWith('|') ? [i + 1] : []));
}

/** Tracked and new source / Markdown files; the generated CODEMAP has one line per file, the generated wasm module
 *  one base64 line. */
export function lintedFiles(): string[] {
  const all = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' });
  return all
    .split('\n')
    .filter((f) => (SOURCE.test(f) || f.endsWith('.md')) && !f.startsWith('dist/') && f !== 'docs/CODEMAP.md')
    .filter((f) => f !== 'packages/kernels/src/wasm-bytes.ts')
    .filter((f) => existsSync(f));
}

/** Rewrite of `text` for a file of this name; null when the writer would leave it as is. */
function rewrite(file: string, text: string): string | null {
  if (overlong(text).length === 0) return null;
  const next = wrapLong(text, file.slice(file.lastIndexOf('.') + 1));
  return next === text ? null : next;
}

/** `file:line` of over-long lines the writer would re-flow; reads only, never writes. */
export function pendingWraps(files: string[], read: (f: string) => string = (f) => readFileSync(f, 'utf8')): string[] {
  return files.flatMap((f) => {
    const text = read(f);
    return rewrite(f, text) === null ? [] : overlong(text).map((n) => `${f}:${n}`);
  });
}

if (import.meta.main) {
  if (process.argv.includes('--check')) {
    const pending = pendingWraps(lintedFiles());
    for (const p of pending) console.log(`${p}: would be wrapped, run npm run fix`);
    process.exit(pending.length > 0 ? 1 : 0);
  }
  let left = 0;
  for (const f of lintedFiles()) {
    const text = readFileSync(f, 'utf8');
    const next = rewrite(f, text) ?? text;
    if (next !== text) writeFileSync(f, next);
    for (const n of overlong(next)) {
      console.log(`${f}:${n}: over ${WIDTH} characters, wrap by hand`);
      left++;
    }
  }
  process.exit(left > 0 ? 1 : 0);
}
