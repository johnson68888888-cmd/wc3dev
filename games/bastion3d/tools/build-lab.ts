// Builds the review lab into dist/model-lab: 测试地图.html, its models as scripts in models/, and bastion3d.html, which
// passes older links such as bastion3d.html#<exhibit> on to it.
// Usage: npm run build:lab -w @wc3dev/bastion3d
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.resolve(root, '../../dist/model-lab');
const PAGE = '测试地图.html';
mkdirSync(outDir, { recursive: true });
await build({ root, mode: 'model-lab', logLevel: 'warn', build: { outDir } });
writeFileSync(
  path.join(outDir, 'bastion3d.html'),
  `<!doctype html><meta charset="utf-8"><script>location.replace('./${PAGE}' + location.hash)</script>`,
);
// models no page asks for any more
const html = readFileSync(path.join(outDir, PAGE), 'utf8');
const models = path.join(outDir, 'models');
for (const file of readdirSync(models)) if (!html.includes(file.slice(0, -3))) rmSync(path.join(models, file));
console.log(PAGE, Math.round(html.length / 1e6), 'MB');
