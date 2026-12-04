// Shared Playwright helpers for game smoke tests.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, type Page } from '@playwright/test';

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

/** Desktop budgets from docs/rules/performance.md, checked by every game's smoke test on its opening view. */
export const BUDGET = { drawCalls: 300, triangles: 10_000_000 } as const;

/** Draw calls and triangles of the last frame, from the perf HUD (the page must be opened with `#perf`). */
export async function frameStats(page: Page): Promise<{ calls: number; tris: number }> {
  const hud = page.locator('#perf-hud[data-calls]');
  await hud.waitFor({ timeout: 30_000 });
  return { calls: Number(await hud.getAttribute('data-calls')), tris: Number(await hud.getAttribute('data-tris')) };
}

/** Asserts the current frame is within BUDGET and draws something. */
export async function expectInBudget(page: Page): Promise<void> {
  const s = await frameStats(page);
  expect(s.calls, 'draw calls').toBeGreaterThan(0);
  expect(s.calls, 'draw calls').toBeLessThanOrEqual(BUDGET.drawCalls);
  expect(s.tris, 'triangles').toBeLessThanOrEqual(BUDGET.triangles);
}
