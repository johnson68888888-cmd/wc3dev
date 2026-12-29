// Read tracked and new Bastion sources, keeping line numbers through comment and literal removal.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const root = 'native/bastion/';
export const read = (path: string): string => readFileSync(root + path, 'utf8').replaceAll('\r', '');
export const testFile = /\/(?:\w*tests\/.+|\w*tests|checks|games|traits|smith|traces)\.rs$/;

export function fingerprint(text: string, length: number): string {
  return createHash('sha256').update(text).digest('base64url').slice(0, length);
}

export function sources(): string[] {
  const args = ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', root];
  return execFileSync('git', args, { encoding: 'utf8' })
    .split('\0')
    .filter((p) => /\.(rs|gd|gdshader(?:inc)?|mjs)$/.test(p) && existsSync(p))
    .map((p) => p.slice(root.length))
    .sort();
}

export interface Source {
  path: string;
  lines: string[];
  code: string[];
  normalized: string[];
  comments: { line: number; body: string }[];
}

const slash = /\/\/[^\n]*|\/\*[\s\S]*?\*\//;
const quoted = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/;
const rust = new RegExp(
  [slash, /\br(#*)".*?"\1/, /'(?:\\.|[^'\\\n])'/, /"(?:\\.|[^"\\])*"/].map((r) => r.source).join('|'),
  'gs',
);
const gd = new RegExp([/#[^\n]*/, /""".*?"""|'''.*?'''/, quoted].map((r) => r.source).join('|'), 'gs');
const js = new RegExp([slash, quoted, /\x60(?:\\.|[^\x60\\])*\x60/].map((r) => r.source).join('|'), 'gs');

function tokens(path: string): RegExp {
  if (path.endsWith('.rs')) return rust;
  if (path.endsWith('.gd')) return gd;
  return js;
}

export function parse(path: string, text: string): Source {
  const raw = text.replaceAll('\r', '').replace(/\n$/, '');
  const comments: Source['comments'] = [];
  const literals: string[] = [];
  let cursor = 0;
  let line = 1;
  const masked = raw.replace(tokens(path), (part: string, ...rest: unknown[]) => {
    const at = rest.at(-2) as number;
    line += raw.slice(cursor, at).split('\n').length - 1;
    cursor = at;
    if (/^(?:#|\/\/|\/\*)/.test(part)) {
      const body = part.replace(/^#+|^\/[/*!]+|\*\/$/g, '');
      comments.push({ line, body });
      return part.replace(/[^\n]+/g, ' ');
    }
    // Keep literals distinct in copies, but hide braces, comment markers and API names from the rules.
    return part.replace(/[^\n]+/g, (value) => `\0${literals.push(value) - 1}\0`);
  });
  const code = masked.split('\n');
  const normalized = code.map((s) =>
    s.replace(/\s+/g, '').replace(/\0(\d+)\0/g, (_, id: string) => literals[Number(id)]),
  );
  return { path, lines: raw.split('\n'), code, normalized, comments };
}
