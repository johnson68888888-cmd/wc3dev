// Creates games/<name> from games/_template: copies the files, renames `_template` everywhere, lists the new files in
// docs/CODEMAP.md, names the game in CLAUDE.md's directory map, gives its e2e specs a CI group, installs.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Copies games/_template (without node_modules / dist) to `dir` and replaces `_template` with `name` in every file. */
export function copyTemplate(name: string, dir: string): void {
  cpSync('games/_template', dir, {
    recursive: true,
    filter: (src: string): boolean => !/node_modules|[/\\]dist$/.test(src),
  });
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    const text = readFileSync(file, 'utf8');
    if (text.includes('_template')) writeFileSync(file, text.replaceAll('_template', name));
  }
}

/** CODEMAP with the template's section copied for `name` at the end (the new files start with the same purposes). */
export function codemapWith(codemap: string, name: string): string {
  const section = /^## games\/_template\n[\s\S]*?(?=^## |(?![\s\S]))/m.exec(codemap)?.[0];
  if (!section) throw new Error('docs/CODEMAP.md has no "## games/_template" section');
  return `${codemap.trimEnd()}\n\n${section.replaceAll('_template', name).trimEnd()}\n`;
}

/** e2e workflow with an e2e group of its own for `name`'s specs, after the last group. */
export function ciWith(ci: string, name: string): string {
  const groups = [...ci.matchAll(/^( *)- \{ part: .+ \}$/gm)];
  const last = groups.at(-1);
  if (!last) throw new Error('no e2e matrix groups in the e2e workflow');
  const at = last.index + last[0].length;
  return `${ci.slice(0, at)}\n${last[1]}- { part: ${name}, args: ${name}/e2e }${ci.slice(at)}`;
}

/** CLAUDE.md with `name` in the directory map's games line, before the template. */
export function claudeWith(claude: string, name: string): string {
  const out = claude.replace(/^(games\/ .*?)(_template)/m, `$1${name}  $2`);
  if (out === claude) throw new Error('CLAUDE.md has no "games/ … _template" line');
  return out;
}

const CLAUDE = 'CLAUDE.md';
const CODEMAP = 'docs/CODEMAP.md';
const CI = '.github/workflows/e2e.yml';

if (import.meta.main) {
  const name = process.argv[2];
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) {
    console.error('usage: npm run new-game <name>   (lowercase letters, digits, dashes)');
    process.exit(1);
  }
  const dir = `games/${name}`;
  if (existsSync(dir)) {
    console.error(`${dir} already exists`);
    process.exit(1);
  }
  copyTemplate(name, dir);
  writeFileSync(CODEMAP, codemapWith(readFileSync(CODEMAP, 'utf8'), name));
  writeFileSync(CI, ciWith(readFileSync(CI, 'utf8'), name));
  writeFileSync(CLAUDE, claudeWith(readFileSync(CLAUDE, 'utf8'), name));
  execFileSync('npm', ['install'], { stdio: 'inherit' });
  console.log(`created ${dir}: npm run dev -w @wc3dev/${name}`);
}
