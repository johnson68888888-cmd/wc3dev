// Interface text in several languages: t`第${n}波` returns the source (Chinese) text as written, or its entry in the
// active language's table, keyed by the source with each ${…} replaced by {0}, {1}, … (the table may reorder them).

export type Lang = 'zh' | 'en';
export const LANGS: readonly Lang[] = ['zh', 'en'];
/** Where the chosen language is kept (localStorage); `?lang=en` in the address overrides it for one visit. */
export const LANG_KEY = 'wc3dev.lang';
/** Each language's own name, for the chooser (the same in every language). */
export const LANG_NAMES: Readonly<Record<Lang, string>> = { zh: '中文', en: 'English' };

type Table = Readonly<Record<string, string>>;
type Parsed = { parts: readonly string[]; slots: readonly number[] };
type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };
type Env = { location?: { search?: string }; localStorage?: Store };

const tables = new Map<Lang, Table>();
const parsed = new Map<Lang, WeakMap<TemplateStringsArray, Parsed | null>>();

function detect(): Lang {
  try {
    const g = globalThis as Env;
    const v = /[?&]lang=(\w+)/.exec(g.location?.search ?? '')?.[1] ?? g.localStorage?.getItem(LANG_KEY);
    return LANGS.find((l) => l === v) ?? 'zh';
  } catch {
    return 'zh';
  }
}

let lang: Lang = detect();

/** The language text is built in: fixed for a page load (a switch saves the choice and reloads). */
export const currentLang = (): Lang => lang;

/** Keeps `l` for the next page load (the caller reloads); false where storage is unavailable. */
export function saveLang(l: Lang): boolean {
  try {
    (globalThis as Env).localStorage?.setItem(LANG_KEY, l);
    return true;
  } catch {
    return false;
  }
}

/** Tests only: build later text in another language (already built strings keep theirs). */
export function useLang(l: Lang): void {
  lang = l;
}

/** Adds entries for a language; later entries win. */
export function addTable(l: Lang, table: Table): void {
  tables.set(l, { ...tables.get(l), ...table });
}

/** The table key of a template's pieces: `第${n}波` → 第{0}波. */
export function textKey(pieces: readonly string[]): string {
  let k = pieces[0];
  for (let i = 1; i < pieces.length; i++) k += `{${i - 1}}${pieces[i]}`;
  return k;
}

function parse(text: string): Parsed {
  const parts: string[] = [];
  const slots: number[] = [];
  let last = 0;
  for (const m of text.matchAll(/\{(\d+)\}/g)) {
    parts.push(text.slice(last, m.index));
    slots.push(Number(m[1]));
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return { parts, slots };
}

function fill(parts: readonly string[], slots: readonly number[] | null, vals: readonly unknown[]): string {
  let s = parts[0];
  for (let i = 1; i < parts.length; i++) s += String(vals[slots ? slots[i - 1] : i - 1]) + parts[i];
  return s;
}

/** Tagged template for player-facing text: t`开始战役`, t`第${n}波`. */
export function t(pieces: TemplateStringsArray, ...vals: readonly unknown[]): string {
  if (lang === 'zh') return vals.length ? fill(pieces, null, vals) : pieces[0];
  let cache = parsed.get(lang);
  if (!cache) {
    cache = new WeakMap();
    parsed.set(lang, cache);
  }
  let p = cache.get(pieces);
  if (p === undefined) {
    const hit = tables.get(lang)?.[textKey(pieces)];
    p = hit === undefined ? null : parse(hit);
    cache.set(pieces, p);
  }
  return p ? fill(p.parts, p.slots, vals) : fill(pieces, null, vals);
}

/** Text whose source is only known at run time (an id that is also a label, such as a tab name). */
export function tr(source: string): string {
  return lang === 'zh' ? source : (tables.get(lang)?.[source] ?? source);
}
