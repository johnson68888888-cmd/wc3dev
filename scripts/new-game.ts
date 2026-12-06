// Creates games/<name> from games/_template: copies the files, renames `_template` everywhere, installs.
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
  execFileSync('npm', ['install'], { stdio: 'inherit' });
  console.log(`created ${dir}: npm run dev -w @wc3dev/${name}`);
}
