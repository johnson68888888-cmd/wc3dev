// Guard the engine boundary, deterministic step inputs and the exact Rust lints suppressed on each item.
import type { rustFunctions } from './functions.ts';
import { type Source, testFile } from './source.ts';

type Flag = (rule: string, line: number) => void;
const engine = new RegExp(
  /\b(?:godot|gdext|godot_api|gdextension|GodotClass|Gd|GString|Variant|Dictionary|StringName|Node[23]D)\b/.source +
    /|\b(?:Vector[234]i?|Packed\w+Array|Transform[23]D|RefCounted|ExtensionLibrary|Base(?=\s*<))\b/.source,
);
const host = /^src\/(?:bin\/|worker\/|league\/|timing\.rs$|session\.rs$|replay\/viewer\.rs$)/;
const clock = /\b(?:Instant|SystemTime|UNIX_EPOCH|chrono|clock_gettime|gettimeofday)\b|::\s*now\s*\(/;

function scopeEnd(body: string, from: number): number {
  let depth = 0;
  for (let i = from; i < body.length; i++) {
    if (body[i] === '{') depth++;
    if (body[i] === '}' && --depth < 0) return i;
  }
  return body.length;
}

function checkSets(body: string, flag: Flag): void {
  // Only local membership sets can be audited without type information. A set cannot escape through an alias.
  const binding = /\blet\s+(?:mut\s+)?(\w+)\s*=\s*(?:std\s*::\s*collections\s*::\s*)?HashSet\s*::\s*new\(\s*\)/g;
  const safe = /^\s*\.\s*(?:contains|insert|remove|clear|is_empty|len|reserve)\s*\(/;
  const rest = body.replace(binding, (decl: string, name: string, start: number) => {
    const uses = new RegExp(`\\b${name}\\b`, 'g');
    uses.lastIndex = start + decl.length;
    const end = scopeEnd(body, uses.lastIndex);
    for (const use of body.matchAll(uses)) {
      if (use.index >= end) break;
      if (!safe.test(body.slice(use.index + name.length))) flag('hash', lineAt(body, use.index));
    }
    return decl.replace('HashSet', '       ');
  });
  const local = rest.replace(/\buse\s+std::collections::HashSet\s*;/g, (s) => ' '.repeat(s.length));
  for (const m of local.matchAll(/\bHashSet\b/g)) flag('hash', lineAt(body, m.index));
}

function lineAt(body: string, at: number): number {
  return body.slice(0, at).split('\n').length;
}

export function boundaries({ path, code }: Source, flag: Flag): void {
  if (path.startsWith('bridge/')) return;
  const body = code.join('\n');
  const simulation = path.startsWith('src/') && !testFile.test(path);
  const check = (pattern: RegExp, rule: string): void => {
    const at = body.search(pattern);
    if (at >= 0) flag(rule, lineAt(body, at));
  };
  check(engine, 'engine');
  if (!simulation) return;
  if (!host.test(path)) check(clock, 'clock');
  if (path === 'src/space/near.rs') {
    check(/\.\s*ids\b(?!\s*\.\s*(?:get|clear|insert)\s*\()/, 'hash');
    check(/(?<!ids: std::collections::)\bHashMap\b/, 'hash');
  } else check(/\bHashMap\b/, 'hash');
  if (body.includes('HashSet')) checkSets(body, flag);
}

export function allows(code: string[], spans: ReturnType<typeof rustFunctions>, flag: Flag): void {
  const body = code.join('\n');
  for (const m of body.matchAll(/#\s*!?\s*\[([^\]]*\ballow\s*\([^\]]*)\]/g)) {
    const line = lineAt(body, m.index);
    const end = m.index + m[0].length;
    const next = body.slice(end).search(/\S/);
    const target = lineAt(body, end + next);
    const item = spans.find((s) => s.start + 1 === target);
    const args = m[0].replace(/\s/g, '') === '#[allow(clippy::too_many_arguments)]';
    flag(args && item ? `args.${item.name}` : 'allow', line);
  }
}
