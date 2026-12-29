// Measure physical function spans from the declaration through the closing brace or last indented line.
interface Span {
  name: string;
  start: number;
  end: number;
}

function* delimiters(code: string[], start: number, column: number): Generator<[string, number]> {
  for (let i = start, offset = column; i < code.length; i++, offset = 0) {
    for (const [mark] of code[i].slice(offset).matchAll(/[{};()[\]]/g)) yield [mark, i];
  }
}

function rustEnd(code: string[], start: number, column: number): number {
  let depth = 0;
  for (const [mark, i] of delimiters(code, start, column)) {
    if (mark === ';' && !depth) return i;
    if (mark === ';') continue;
    depth += '([{'.includes(mark) ? 1 : -1;
    if (mark === '}' && !depth) return i;
  }
  return code.length - 1;
}

export function rustFunctions(code: string[]): Span[] {
  const spans: Span[] = [];
  const scopes: string[] = [];
  let depth = 0;
  for (const [i, line] of code.entries()) {
    const scope = /^\s*(?:pub(?:\(\w+\))?\s+)?(?:impl|trait|mod)\s+([^{]+)\{/.exec(line);
    if (scope) scopes[depth] = scope[1].replace(/\s+/g, '');
    for (const m of line.matchAll(/\bfn\s+(\w+)/g)) {
      const name = [...scopes.filter(Boolean), m[1]].join('.');
      spans.push({ name, start: i, end: rustEnd(code, i, m.index) });
    }
    for (const [brace] of line.matchAll(/[{}]/g)) depth += brace === '{' ? 1 : -1;
    if (scopes.length > depth) scopes.length = Math.max(0, depth);
  }
  return spans;
}

function gdEnd(code: string[], start: number, indent: number): number {
  let last = start;
  let signature = true;
  for (let i = start; i < code.length; i++) {
    const column = code[i].search(/\S/);
    if (column < 0) continue;
    if (!signature && column <= indent) break;
    if (/\)\s*(?:->[^:]*)?:/.test(code[i])) signature = false;
    last = i;
  }
  return last;
}

export function gdFunctions(code: string[]): Span[] {
  const spans: Span[] = [];
  for (const [start, line] of code.entries()) {
    const m = /^(\s*)(?:static\s+)?func(?:\s+(\w+))?\s*\(/.exec(line);
    if (m) spans.push({ name: m[2] ?? 'lambda', start, end: gdEnd(code, start, m[1].length) });
  }
  return spans;
}
