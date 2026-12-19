// The local page server: serves the folder of a page, nothing else.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { pageUrl } from './serve.ts';

const dir = mkdtempSync(path.join(tmpdir(), 'serve-'));
mkdirSync(path.join(dir, 'site/models'), { recursive: true });
writeFileSync(path.join(dir, 'site/game.html'), '<p>孤城</p>');
writeFileSync(path.join(dir, 'site/models/a.glb'), Buffer.from([1, 2, 3]));
writeFileSync(path.join(dir, 'secret.txt'), 'x');
afterAll(() => rmSync(dir, { recursive: true }));

test('serves a page and the files beside it, and nothing outside its folder', async () => {
  const url = await pageUrl(path.join(dir, 'site/game.html'));
  const page = await fetch(url);
  expect(page.headers.get('content-type')).toContain('text/html');
  expect(await page.text()).toBe('<p>孤城</p>');
  expect((await (await fetch(new URL('models/a.glb', url))).bytes()).length).toBe(3);
  expect((await fetch(new URL('models', url))).status).toBe(404);
  expect((await fetch(new URL('/..%2fsecret.txt', url))).status).toBe(404);
});
