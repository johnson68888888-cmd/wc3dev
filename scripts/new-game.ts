// Creates games/<name> from games/_template: copies the files, renames the package, installs.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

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
cpSync('games/_template', dir, {
  recursive: true,
  filter: (src: string): boolean => !/node_modules|[/\\]dist$/.test(src),
});
for (const file of ['package.json', 'index.html', 'DESIGN.md', 'e2e/smoke.spec.ts', 'src/main.ts']) {
  const path = `${dir}/${file}`;
  if (existsSync(path)) writeFileSync(path, readFileSync(path, 'utf8').replaceAll('_template', name));
}
execFileSync('npm', ['install'], { stdio: 'inherit' });
console.log(`created ${dir}: npm run dev -w @wc3dev/${name}`);
