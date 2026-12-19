// Screenshot comparison on the real GPU: builds the game, shoots the fixed scenes (games/bastion3d/e2e/shot-scenes.ts)
// and compares each with its baseline in games/bastion3d/e2e/baselines/. Exit code 1 when a shot changed.
// Usage: npm run shots [-- <shot names>] [--no-build]      compare; changed shots land in shots/compare/ as
//          <name>-before.webp, <name>-now.webp, <name>-diff.webp
//        npm run shots:update [-- <shot names>]            compare, then make the changed shots (or every named shot)
//          the new baselines
// Baselines belong to one GPU: another machine shoots its own from the old commit first.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from '@playwright/test';
import { expectRealGPU, watchErrors } from '../../../e2e-utils.ts';
import { launchRealGPU } from '../../../scripts/browser.ts';
import { installClock, lastFrameShown } from '../../../scripts/page-clock.ts';
import { diffShots, isChanged, type Picture } from '../../../scripts/shot-diff.ts';
import { SCENE_SHOTS, SCENES, type Scene, type ShotName } from '../e2e/shot-scenes.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const BASE = path.join(import.meta.dirname, '../e2e/baselines');
const OUT = path.join(ROOT, 'shots/compare');
const SIZE = { width: 1600, height: 900 };
const WEBP_QUALITY = 0.9;
/** Scenes shot at the same time, each in its own browser; a fourth gains nothing. */
const BROWSERS = 3;
/** The held clock steps once per display frame: without the 60 Hz cap a step takes as long as its frame. */
const UNCAPPED = ['--disable-frame-rate-limit', '--disable-gpu-vsync'];

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: { update: { type: 'boolean', default: false }, 'no-build': { type: 'boolean', default: false } },
});
const unknown = positionals.filter((n) => !(n in SCENE_SHOTS));
if (unknown.length) throw Error(`no such shot: ${unknown.join(', ')}; shots: ${Object.keys(SCENE_SHOTS).join(', ')}`);
const wanted = (n: ShotName): boolean => !positionals.length || positionals.includes(n);

/** Image bytes or raw pixels -> webp and back, in a blank page (the browser has the codec). */
async function toWebp(codec: Page, src: Buffer | Picture): Promise<Buffer> {
  const raw = 'data' in src && !Buffer.isBuffer(src) ? { width: src.width, height: src.height } : null;
  const bytes = Buffer.isBuffer(src) ? src : Buffer.from(src.data.buffer);
  const out = await codec.evaluate(
    async ([b64, raw, quality]) => {
      const bytes = Uint8Array.fromBase64(b64);
      const image = raw
        ? new ImageData(new Uint8ClampedArray(bytes.buffer), raw.width, raw.height)
        : await createImageBitmap(new Blob([bytes]));
      const canvas = new OffscreenCanvas(image.width, image.height);
      const ctx = canvas.getContext('2d');
      if (image instanceof ImageData) ctx?.putImageData(image, 0, 0);
      else ctx?.drawImage(image, 0, 0);
      const webp = await canvas.convertToBlob({ type: 'image/webp', quality });
      return new Uint8Array(await webp.arrayBuffer()).toBase64();
    },
    [bytes.toString('base64'), raw, WEBP_QUALITY] as const,
  );
  return Buffer.from(out, 'base64');
}
async function decode(codec: Page, file: Buffer): Promise<Picture> {
  const p = await codec.evaluate(async (b64) => {
    const image = await createImageBitmap(new Blob([Uint8Array.fromBase64(b64)]));
    const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d');
    ctx?.drawImage(image, 0, 0);
    const data = ctx?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray();
    return { width: image.width, height: image.height, b64: new Uint8Array(data.buffer).toBase64() };
  }, file.toString('base64'));
  return { width: p.width, height: p.height, data: new Uint8ClampedArray(Buffer.from(p.b64, 'base64')) };
}

/** Compares a fresh shot with its baseline, writes the pictures of a changed one and returns its report line. */
async function judge(codec: Page, name: ShotName, png: Buffer): Promise<{ changed: boolean; line: string }> {
  const now = await toWebp(codec, png);
  const file = path.join(BASE, `${name}.webp`);
  const old = existsSync(file) ? readFileSync(file) : null;
  const diff = old && diffShots(await decode(codec, old), await decode(codec, now));
  const changed = isChanged(diff);
  if (changed) {
    const save = (kind: string, b: Buffer): void => writeFileSync(path.join(OUT, `${name}-${kind}.webp`), b);
    save('now', now);
    if (old) save('before', old);
    if (diff) save('diff', await toWebp(codec, diff.picture));
  }
  if (opt.update && (changed || positionals.length)) writeFileSync(file, now);
  const pct = (v: number): string => `${(v * 100).toFixed(3)}%`.padStart(8);
  const numbers = diff ? `${pct(diff.ratio)}  最密处 ${pct(diff.spot)}` : old ? '尺寸变了' : '没有基准图';
  return { changed, line: `${changed ? '有差异' : '一致  '}  ${numbers}  ${name}  ${SCENE_SHOTS[name]}` };
}

/** Shoots scenes off `queue` until it is empty. */
async function shoot(queue: Scene[], changed: ShotName[]): Promise<void> {
  const browser = await launchRealGPU({ args: UNCAPPED });
  const codec = await browser.newPage();
  for (let scene = queue.shift(); scene; scene = queue.shift()) {
    const context = await browser.newContext({ viewport: SIZE });
    const page = await context.newPage();
    const errors = await watchErrors(page);
    await installClock(page);
    await scene.run(page, async (name) => {
      if (!wanted(name)) return;
      await expectRealGPU(page);
      await lastFrameShown(page);
      const r = await judge(codec, name, await page.screenshot({ animations: 'disabled' }));
      if (r.changed) changed.push(name);
      console.log(r.line);
    });
    if (errors.length) throw Error(`page errors in ${scene.shots[0]}: ${errors.join(' | ')}`);
    await context.close();
  }
  await browser.close();
}

if (!opt['no-build']) execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
rmSync(OUT, { recursive: true, force: true });
for (const dir of [OUT, BASE]) mkdirSync(dir, { recursive: true });
const changed: ShotName[] = [];
// the long scenes first, so that none is left to run alone at the end
const queue = SCENES.filter((s) => s.shots.some(wanted)).sort((a, b) => b.shots.length - a.shots.length);
await Promise.all(Array.from({ length: BROWSERS }, () => shoot(queue, changed)));
if (!changed.length && !(opt.update && positionals.length)) console.log('没有差异');
else if (opt.update) console.log(`基准图已更新：${(positionals.length ? positionals : changed).join(' ')}`);
else console.log(`有差异 ${changed.length} 张，对比图在 shots/compare/：${changed.join(' ')}`);
process.exitCode = changed.length && !opt.update ? 1 : 0;
