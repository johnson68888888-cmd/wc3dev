// Builds the review lab into dist/model-lab: one HTML file per page (src/data/lab-pages.ts), and bastion3d.html, which
// lists them and sends an old link such as bastion3d.html#<exhibit> to the page that has it.
// Usage: npm run build:lab -w @wc3dev/bastion3d [-- <page>...]      pages: base canyon thornwood legion heroes tide sky
//        calamity arcane
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { ARCANE } from '../src/data/arcane-lab.ts';
import { EMPEROR } from '../src/data/calamity-emperor.ts';
import { MATRIARCH } from '../src/data/calamity-matriarch.ts';
import { FLAME_AURA } from '../src/data/caldera.ts';
import { CANYON_MODELS } from '../src/data/canyon-lab.ts';
import { LAB_KEYS, LAB_PAGES, type LabPage } from '../src/data/lab-pages.ts';
import { SKY } from '../src/data/sky-lab.ts';
import { THORNWOOD_MODELS } from '../src/data/thornwood-lab.ts';
import { HALLS } from '../src/data/tide-lab.ts';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.resolve(root, '../../dist/model-lab');
const asked = process.argv.slice(2);
const wrong = asked.find((p) => !LAB_KEYS.includes(p as LabPage));
if (wrong) throw Error(`No lab page ${wrong}: ${LAB_KEYS.join(' ')}`);

function index(): string {
  const owner: Record<string, string> = {};
  for (const m of CANYON_MODELS) owner[m.name] = LAB_PAGES.canyon;
  for (const m of THORNWOOD_MODELS) owner[m.name] = LAB_PAGES.thornwood;
  owner[FLAME_AURA.name] = LAB_PAGES.canyon;
  for (const { name } of HALLS) owner[name] = LAB_PAGES.tide;
  for (const { name } of Object.values(SKY)) owner[name] = LAB_PAGES.sky;
  for (const { name } of [MATRIARCH, EMPEROR]) owner[name] = LAB_PAGES.calamity;
  for (const { name } of Object.values(ARCANE)) owner[name] = LAB_PAGES.arcane;
  for (const title of Object.values(LAB_PAGES)) owner[title] = title;
  const links = Object.values(LAB_PAGES).map((t) => `<li><a href="./${t}.html">${t}</a>`);
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>模型测试</title>
<style>
body{background:#120f0d;color:#edcf96;font:20px/2 "Microsoft YaHei",sans-serif;padding:8vh 10vw}
a{color:inherit}
</style>
<h1>模型测试</h1><ul>${links.join('')}</ul>
<script>
const owner = ${JSON.stringify(owner)};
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
