// Walks the built review lab on the real GPU and takes a picture at every stop; prints how long each change took and
// every error of the page. The browser keeps its shader cache, so a second walk is a quick one.
// Usage: node tools/lab-look.ts <folder> 尸潮阵营 兵工/哀鸣风琴塔/施工 万象奥庭   (a name goes by the address, /names by
// clicks on its bars; `--cold` starts without a cache, `--wait=ms` before each picture, 700 by default)
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { realGPU } from '../../../scripts/browser.ts';

const root = path.resolve(import.meta.dirname, '../../..');
const args = process.argv.slice(2);
const [out = '.snaps/lab', ...stops] = args.filter((a) => !a.startsWith('--'));
const wait = Number(args.find((a) => a.startsWith('--wait='))?.slice(7) ?? 700);
const cache = path.join(root, 'node_modules/.cache/lab-look');
if (args.includes('--cold')) rmSync(cache, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const browser = await chromium.launchPersistentContext(cache, {
  ...realGPU,
  viewport: { width: 1600, height: 900 },
});
const page = browser.pages()[0] ?? (await browser.newPage());
const told = new Set<string>();
function tell(text: string): void {
  if (told.size < 8 && !told.has(text)) console.log('ERROR', text.slice(0, 400));
  told.add(text);
}
page.on('pageerror', (e) => tell(e.stack ?? e.message));
page.on('console', (m) => m.type() === 'error' && tell(m.text()));

/** The page is there and drawn. */
async function settled(): Promise<void> {
  await page.waitForFunction(
    () => {
      const lab = document.getElementById('model-lab');
      return lab && !lab.inert && !document.getElementById('lab-wait');
    },
    undefined,
    { timeout: 40_000 },
  );
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}
let shots = 0;
async function shoot(name: string, since: number): Promise<void> {
  console.log(String(shots).padStart(2, '0'), name, `${Date.now() - since} ms`);
  await page.waitForTimeout(wait);
  const file = `${String(shots++).padStart(2, '0')}.jpg`;
  await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 82 });
}

const lab = pathToFileURL(path.join(root, 'dist/model-lab/测试地图.html')).href;
for (const [k, stop] of stops.entries()) {
  const [name = '', ...clicks] = stop.split('/');
  const hash = `#${encodeURIComponent(name)}`;
  let since = Date.now();
  if (k) await page.evaluate((h) => location.assign(h), hash);
  else await page.goto(lab + hash, { waitUntil: 'commit' });
  await page.waitForTimeout(30);
  await settled();
  await shoot(name, since);
  for (const click of clicks) {
    since = Date.now();
    const bars = page.locator('#model-lab :is(nav, footer) button:visible');
    await bars
      .filter({ hasText: new RegExp(`^${click}$`) })
      .first()
      .click({ timeout: 3000 });
    await settled();
    await shoot(`  ${click}`, since);
  }
}
await browser.close();
