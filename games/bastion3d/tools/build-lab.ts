// Builds the review lab into dist/model-lab: one HTML file per page (src/data/lab-pages.ts), and bastion3d.html, which
// lists them and sends an old link such as bastion3d.html#<exhibit> to the page that has it.
// Usage: npm run build:lab -w @wc3dev/bastion3d [-- <page>...]      pages: base canyon thornwood legion heroes tide sky
//        calamity arcane
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { LAB_INDEX } from '../src/data/lab-index.ts';
import { LAB_KEYS, LAB_PAGES, LAB_SIDES, type LabPage } from '../src/data/lab-pages.ts';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.resolve(root, '../../dist/model-lab');
const asked = process.argv.slice(2);
const wrong = asked.find((p) => !LAB_KEYS.includes(p as LabPage));
if (wrong) throw Error(`No lab page ${wrong}: ${LAB_KEYS.join(' ')}`);

function index(): string {
  const list = (pages: readonly LabPage[]) =>
    pages.map((p) => `<a href="./${LAB_PAGES[p]}.html">${LAB_PAGES[p]}</a>`).join('');
  const sides = Object.entries(LAB_SIDES).map(([side, pages]) => `<section><h2>${side}</h2>${list(pages)}</section>`);
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>测试地图</title>
<style>
body{background:#120f0d;color:#edcf96;font:20px/1.6 "Microsoft YaHei",sans-serif;padding:8vh 10vw}
main{display:flex;flex-wrap:wrap;gap:32px 64px}
h1,h2{font-weight:500}
h2{font-size:16px;color:#baa98d;margin:0 0 8px}
a{display:block;padding:6px 0;color:inherit;text-decoration:none}
a:hover{color:#fff0c3}
</style>
<h1>测试地图</h1><main>${sides.join('')}</main>
<script>
const owner = ${JSON.stringify(LAB_INDEX)};
const name = decodeURIComponent(location.hash.slice(1));
if (name) location.replace('./' + (owner[name] ?? '${LAB_PAGES.base}') + '.html#' + name);
</script></html>
`;
}

mkdirSync(outDir, { recursive: true });
for (const page of asked.length ? (asked as LabPage[]) : LAB_KEYS) {
  process.env.VITE_LAB_PAGE = page;
  await build({ root, mode: 'model-lab', logLevel: 'warn', build: { outDir } });
  const file = path.join(outDir, `${LAB_PAGES[page]}.html`);
  console.log(LAB_PAGES[page], Math.round(statSync(file).size / 1e6), 'MB');
}
writeFileSync(path.join(outDir, 'bastion3d.html'), index());
