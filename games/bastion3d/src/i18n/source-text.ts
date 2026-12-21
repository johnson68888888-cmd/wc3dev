// Reads source code for its player-facing text (tests and tools): the keys of every t`…` template and every Chinese
// character or punctuation mark written outside one (a string, JSX text or regex the language switch would miss).

const HAN = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
/** Characters after which a `/` starts a regex rather than a division. */
const BEFORE_REGEX = /[(,=:[!&|?{};+\-*%>~^]/;
const KEYWORD_BEFORE = /\b(return|typeof|case|in|of)\s*$/;
const TAGGED = /(^|[^\w$.])t$/;

export type Bare = { line: number; text: string };
export type SourceText = { keys: string[]; bare: Bare[] };

const ESC: Readonly<Record<string, string>> = { n: '\n', t: '\t', r: '\r', '0': '\0' };
const cooked = (raw: string): string =>
  raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|.)/gs, (_, e: string) =>
    e[0] === 'u' && e.length > 1 ? String.fromCodePoint(Number.parseInt(e.replace(/[u{}]/g, ''), 16)) : (ESC[e] ?? e),
  );

type Frame = { tagged: boolean; pieces: string[]; depth: number };

class Lexer {
  readonly keys: string[] = [];
  readonly bare: Bare[] = [];
  private readonly stack: Frame[] = [];
  private line = 1;
  private i = 0;
  private last = '';
  private readonly code: string;
  constructor(code: string) {
    this.code = code;
  }

  private flag(text: string): void {
    if (HAN.test(text)) this.bare.push({ line: this.line, text: text.trim() });
  }

  private skipTo(end: string): void {
    const stop = this.code.indexOf(end, this.i);
    const to = stop < 0 ? this.code.length : stop + end.length;
    this.line += this.code.slice(this.i, to).match(/\n/g)?.length ?? 0;
    this.i = to;
  }

  private quoted(q: string): void {
    const { code } = this;
    const start = ++this.i;
    while (this.i < code.length && code[this.i] !== q && code[this.i] !== '\n') this.i += code[this.i] === '\\' ? 2 : 1;
    this.flag(code.slice(start, this.i++));
    this.last = q;
  }

  private endTemplate(f: Frame): void {
    this.stack.pop();
    const text = f.pieces.reduce((s, p, k) => (k ? `${s}{${k - 1}}${p}` : p), '');
    if (f.tagged) this.keys.push(cooked(text));
    else this.flag(f.pieces.join('…'));
    this.last = '`';
  }

  /** Reads template text up to its end or the next `${`. */
  private template(): void {
    const { code } = this;
    const f = this.stack[this.stack.length - 1];
    const re = /\\[\s\S]|`|\$\{/g;
    re.lastIndex = this.i;
    let m = re.exec(code);
    while (m && m[0][0] === '\\') m = re.exec(code);
    const end = m ? m.index : code.length;
    const raw = code.slice(this.i, end);
    this.line += raw.match(/\n/g)?.length ?? 0;
    f.pieces.push(raw);
    this.i = m ? end + m[0].length : end;
    if (m?.[0] === '`') this.endTemplate(f);
    else [f.depth, this.last] = [1, '{'];
  }

  private regexStarts(): boolean {
    const before = this.code.slice(Math.max(0, this.i - 12), this.i);
    return this.last === '' || BEFORE_REGEX.test(this.last) || KEYWORD_BEFORE.test(before);
  }

  /** A regex literal, or false when the slash turns out to be a division (no closing slash on the line). */
  private regex(): boolean {
    const { code } = this;
    let j = this.i + 1;
    let cls = false;
    for (; j < code.length && (cls || code[j] !== '/') && code[j] !== '\n'; j++) {
      if (code[j] === '\\') j++;
      else if (code[j] === '[' || code[j] === ']') cls = code[j] === '[';
    }
    if (code[j] !== '/') return false;
    this.flag(code.slice(this.i, j + 1));
    this.i = j + 1;
    this.last = '/';
    return true;
  }

  /** A brace inside a template's `${…}`: the closing one goes back to the template text. */
  private brace(c: string): boolean {
    const top = this.stack[this.stack.length - 1];
    if (!top || top.depth === 0 || (c !== '{' && c !== '}')) return false;
    top.depth += c === '{' ? 1 : -1;
    this.i++;
    if (top.depth === 0) this.template();
    else this.last = c;
    return true;
  }

  private other(c: string): void {
    if (HAN.test(c)) {
      const at = this.i;
      while (this.i < this.code.length && !/[<>{}\n]/.test(this.code[this.i])) this.i++;
      this.flag(this.code.slice(at, this.i));
      return;
    }
    if (c === '\n') this.line++;
    else if (!/\s/.test(c)) this.last = /[\w$]/.test(c) ? 'a' : c;
    this.i++;
  }

  private step(): void {
    const { code } = this;
    const c = code[this.i];
    const next = code[this.i + 1];
    if (c === '/' && next === '/') this.skipTo('\n');
    else if (c === '/' && next === '*') this.skipTo('*/');
    else if (c === "'" || c === '"') this.quoted(c);
    else if (c === '`') {
      this.stack.push({ tagged: TAGGED.test(code.slice(Math.max(0, this.i - 2), this.i)), pieces: [], depth: 0 });
      this.i++;
      this.template();
    } else if (!(c === '/' && this.regexStarts() && this.regex()) && !this.brace(c)) this.other(c);
  }

  run(): SourceText {
    while (this.i < this.code.length) this.step();
    return { keys: this.keys, bare: this.bare };
  }
}

/** Lexes `code` (TS / TSX) far enough to tell strings, templates, regexes and comments from code. */
export const sourceText = (code: string): SourceText => new Lexer(code).run();
