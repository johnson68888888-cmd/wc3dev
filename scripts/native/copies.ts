// Index overlapping windows so trimming either end of a copy can only remove entries.
import { fingerprint, type Source } from './source.ts';

const length = 9;
const header = /^\s*(?:#|(?:pub )?use\b|import\b|shader_type\b|render_mode\b|uniform\b|varying\b|extends\b)/;
interface Window {
  path: string;
  line: number;
  block: string;
}

function* windows(file: Source): Generator<Window> {
  const rows: number[] = [];
  for (const [i, s] of file.code.entries()) {
    if (header.test(s) || (s.includes('\0') && !/[a-z_]/i.test(s))) {
      rows.length = 0;
      continue;
    }
    if (!/\w/.test(s)) continue;
    rows.push(i);
    if (rows.length < length) continue;
    yield { path: file.path, line: rows[0] + 1, block: rows.map((n) => file.normalized[n]).join('\n') };
    rows.shift();
  }
}

function* allWindows(files: Source[]): Generator<Window> {
  for (const file of files) yield* windows(file);
}

export function copies(files: Source[], flag: (path: string, rule: string, line: number, other: string) => void): void {
  const index = Map.groupBy(allWindows(files), (hit) => hit.block);
  for (const [block, matches] of index) {
    if (matches.length < 2) continue;
    const first = matches[0];
    const second = matches.find((m) => m.path !== first.path);
    if (!second) continue;
    const id = fingerprint(block, 12);
    for (const m of matches) {
      const other = m.path === first.path ? second : first;
      flag(m.path, `copy.${id}`, m.line, `${other.path}:${other.line}`);
    }
  }
}
