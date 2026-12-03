// Shared Playwright helpers for game smoke tests.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';

/** file:// URL of a built game page in <repo>/dist. */
export const distUrl = (name: string, hash = '') =>
  pathToFileURL(path.join(import.meta.dirname, 'dist', `${name}.html`)).href + hash;

/** Collects page errors and console errors; blocks web fonts so tests don't depend on the network. */
export async function watchErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ body: '', contentType: 'text/css' }));
  return errors;
}
