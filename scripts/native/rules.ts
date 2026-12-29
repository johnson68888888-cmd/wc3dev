// Collect native source violations with stable identities and live diagnostic locations.
import { purpose } from '../codemap.ts';
import { WIDTH } from '../wrap-long.ts';
import { copies } from './copies.ts';
import { gdFunctions, rustFunctions } from './functions.ts';
import { allows, boundaries } from './rust.ts';
import { fingerprint, type Source } from './source.ts';

export interface Finding {
  path: string;
  rule: string;
  size: number;
  line: number;
  other?: string;
}

const disabled = [
  /^(?:pub(?:\(\w+\))?\s+|static\s+|export\s+|async\s+)*(?:fn|func|function)\s+\w+\s*[(<]/,
  /^(?:let|const|var|uniform|float|int|vec[234]|bool)\s+[\w{[(].*(?:=|;)/,
  /^(?:if|else|for|while|match|switch|loop)\b.*(?:\{.*|:)\s*$/,
  /^#!?\[(?:allow|derive|cfg|test)\b/,
  /^(?:return|break|continue|discard|use|import|await)\b.*;$/,
  /^(?:await\s+|return\s+)?[\w.:[\]]+!?\s*\(.*\)\s*;?$/,
  /^[\w.:[\]]+\s*(?:[-+*/%:]?=(?!=)|\+\+|--).+/,
  /^(?:return|pass|break|continue|discard|else:);?$/,
];
function commented(body: string, gd: boolean): boolean {
  const s = body.replace(/^\s*\*?\s*/, '').trimEnd();
  return disabled.some((r) => r.test(s)) || (gd && /^(?:return\s+.+|if\s+.+:\s*\w+.*)$/.test(s));
}

type Flag = (rule: string, line: number, size?: number) => void;

function checkLines({ path, lines, comments }: Source, flag: Flag): void {
  const gd = path.endsWith('.gd');
  if (lines.length > 300) flag('file', 1, lines.length);
  const marker = gd ? /^#/ : /^(?:\/\/|\/\*)/;
  if (!marker.test(lines[0]) || !/[\p{L}\p{N}]/u.test(purpose(lines[0]))) flag('purpose', 1);
  // Moving or trimming an overflow is fine. A different line cannot inherit its ceiling.
  for (const [i, s] of lines.entries()) {
    if (s.length > WIDTH) flag(`w${fingerprint(s.trimStart().slice(0, WIDTH), 5)}`, i + 1, s.length);
  }
  for (const { line, body } of comments) {
    for (const [i, s] of body.split('\n').entries()) if (commented(s, gd)) flag('comment', line + i);
  }
}

function inspect(file: Source, out: Finding[]): void {
  const { path, code } = file;
  const gd = path.endsWith('.gd');
  const rust = path.endsWith('.rs');
  const flag: Flag = (rule, line, size = 1) => {
    out.push({ path, rule, line, size });
  };
  checkLines(file, flag);
  const spans = rust ? rustFunctions(code) : gd ? gdFunctions(code) : [];
  for (const { name, start, end } of spans) {
    const size = end - start + 1;
    if (size > 50) flag(`fn.${name}`, start + 1, size);
  }
  if (rust) {
    allows(code, spans, flag);
    boundaries(file, flag);
  }
}

export function findings(files: Source[]): Finding[] {
  const out: Finding[] = [];
  for (const file of files) inspect(file, out);
  copies(files, (path, rule, line, other) => out.push({ path, rule, line, size: 1, other }));
  return out;
}
