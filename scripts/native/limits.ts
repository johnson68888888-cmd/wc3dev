// Keep each exception at its measured size, independent of line shifts and scan order.
import { WIDTH } from '../wrap-long.ts';
import type { Finding } from './rules.ts';

const heading = '# Native exceptions by file and rule. Regenerate with node scripts/native/check.ts --update';

function grouped(hits: Finding[]): Map<string, Finding[]> {
  const groups = Map.groupBy(hits, (h) => `${h.path} ${h.rule}`);
  // Identical prefixes can occur more than once in one file.
  for (const group of groups.values()) group.sort((a, b) => b.size - a.size);
  return groups;
}

export function serialize(hits: Finding[]): string {
  const groups = grouped(hits);
  const rows = [heading];
  let row = '';
  let path = '';
  for (const key of [...groups.keys()].sort()) {
    const [file, rule] = key.split(' ');
    const sizes = groups
      .get(key)
      ?.map((h) => h.size)
      .join(',');
    const words = [`${rule}=${sizes}`];
    if (path !== file) words.unshift(`@${file}`);
    path = file;
    for (const word of words) {
      if (row.length + word.length >= WIDTH) {
        rows.push(row);
        row = '';
      }
      row += (row ? ' ' : '') + word;
    }
  }
  if (row) rows.push(row);
  return `${rows.join('\n')}\n`;
}

function parseLimits(list: string): Map<string, number[]> {
  const limits = new Map<string, number[]>();
  let file = '';
  for (const word of list.trim().split('\n').slice(1).join(' ').split(/\s+/)) {
    if (word.startsWith('@')) file = word.slice(1);
    else if (word) {
      const [rule, sizes] = word.split('=');
      const key = `${file} ${rule}`;
      if (!file || !/^\d+(,\d+)*$/.test(sizes) || limits.has(key)) throw new Error(`Bad native limit: ${word}`);
      limits.set(key, sizes.split(',').map(Number));
    }
  }
  return limits;
}

export function location(h: Finding): string {
  const rule = h.rule.startsWith('w') ? 'width' : h.rule.replace(/^args\./, 'allow(clippy::too_many_arguments) ');
  const why = h.other ? ` also in ${h.other}` : '';
  return `${h.path}:${h.line} ${rule}${why}`;
}

export function compare(hits: Finding[], list: string, update: boolean): string[] {
  const limits = parseLimits(list);
  const errors: string[] = [];
  for (const [key, group] of grouped(hits)) {
    const before = limits.get(key) ?? [];
    for (const [i, h] of group.entries()) {
      const limit = before[i] ?? 0;
      if (h.size === limit || (update && h.size < limit)) continue;
      errors.push(`${location(h)} expected ${limit}, found ${h.size}`);
    }
    if (group.length >= before.length) limits.delete(key);
  }
  if (!update) errors.push(...Array.from(limits.keys(), (key) => `Stale native limit: ${key}`));
  return errors;
}
