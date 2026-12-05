// Shared Playwright helpers for game smoke tests.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, type Page } from '@playwright/test';

/** file:// URL of a built game page in <repo>/dist. */
export const distUrl = (name: string, hash = '') =>
  pathToFileURL(path.join(import.meta.dirname, 'dist', `${name}.html`)).href + hash;

/** Opens a built game and waits for its first frame (`runFrames` sets `window.__ready`). */
export async function openGame(page: Page, name: string, hash = ''): Promise<void> {
  await page.goto(distUrl(name, hash));
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
}

// what watchErrors collected per page (errors, and the last console messages of any kind), for timeout messages
const pageErrors = new WeakMap<Page, string[]>();
const pageConsole = new WeakMap<Page, string[]>();

/** Collects page errors, console errors and three.js warnings; blocks web fonts so tests don't depend on the network. */
export async function watchErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  const recent: string[] = [];
  pageErrors.set(page, errors);
  pageConsole.set(page, recent);
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (recent.push(`${m.type()}: ${m.text()}`) > 10) recent.shift();
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    // three.js warns about real mistakes (missing attributes, bad node types) and then renders something anyway
    else if (m.type() === 'warning' && m.text().startsWith('THREE.')) errors.push(`warning: ${m.text()}`);
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ body: '', contentType: 'text/css' }));
  return errors;
}

/** With `navigator.gpu` removed the game shows 「需要最新版浏览器」, sets `__noWebGPU` and reports no error. */
export async function expectNoWebGPUMessage(page: Page, name: string): Promise<void> {
  const errors = await watchErrors(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
  await page.goto(distUrl(name));
  await expect(page.locator('#loading')).toContainText('需要最新版浏览器');
  // a little longer: no load-timeout or late error may follow the message
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as { __noWebGPU?: boolean }).__noWebGPU)).toBe(true);
  expect(errors).toEqual([]);
}

/** Desktop budgets from docs/rules/performance.md, checked by every game's smoke test on its opening view. */
export const BUDGET = { drawCalls: 300, triangles: 10_000_000 } as const;
/** Mid-range phone budgets, checked at the cheapest quality step (counts need no GPU). */
export const PHONE_BUDGET = { drawCalls: 150, triangles: 3_000_000 } as const;
/** Most render pipelines a game may compile (each is a shader compile at load, on every device). */
const PIPELINE_BUDGET = 80;

/** Render pipelines alive now (`__dbg.renderer`; three internals, read by tests only). */
function pipelineCount(page: Page): Promise<number> {
  type Dbg = { __dbg: { renderer: { _pipelines: { caches: Map<unknown, unknown> } } } };
  return page.evaluate(() => (window as unknown as Dbg).__dbg.renderer._pipelines.caches.size);
}

/**
 * Expects the pipelines compiled at load to fit PIPELINE_BUDGET; the returned check fails if play has more (warmUp
 * missed a variant: play stutters when it first shows). Fewer is fine: three releases pipelines of disposed objects.
 */
export async function expectPipelines(page: Page): Promise<() => Promise<void>> {
  const atLoad = await pipelineCount(page);
  expect(atLoad, 'pipelines after load').toBeLessThanOrEqual(PIPELINE_BUDGET);
  return async () => expect(await pipelineCount(page), 'pipelines during play').toBeLessThanOrEqual(atLoad);
}

/** Resolves after `n` animation frames of the page. */
export const nextFrames = (page: Page, n: number): Promise<void> =>
  page.evaluate(
    (n) =>
      new Promise<void>((r) => {
        let k = 0;
        const f = (): void => {
          if (++k >= n) r();
          else requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      }),
    n,
  );

/** Draw calls and triangles of the last frame, from the perf HUD (the page must be opened with `#perf`). */
async function frameStats(page: Page): Promise<{ calls: number; tris: number }> {
  const hud = page.locator('#perf-hud[data-calls]');
  // the HUD refreshes on the next frame after 0.5 s; one software-rendered frame can take tens of seconds in CI
  await hud.waitFor({ timeout: 90_000 }).catch(async (e: Error) => {
    type Dbg = { __dbg?: { renderer?: { info?: { frame?: number } } } };
    const busy = new Promise<string>((r) => setTimeout(() => r('? (page busy)'), 10_000));
    const frame = await Promise.race([page.evaluate(() => (window as Dbg).__dbg?.renderer?.info?.frame), busy]);
    const logs = JSON.stringify({ errors: pageErrors.get(page), console: pageConsole.get(page) });
    const info = `frames drawn: ${frame}; page log: ${logs}`;
    throw new Error(`${e.message}\n${info}`);
  });
  return { calls: Number(await hud.getAttribute('data-calls')), tris: Number(await hud.getAttribute('data-tris')) };
}

/** Asserts that a frame drawn after this call is within `budget` and draws something. */
export async function expectInBudget(page: Page, budget: typeof BUDGET | typeof PHONE_BUDGET = BUDGET): Promise<void> {
  // one frame applies what the caller just changed (quality pin, spawns); the next HUD refresh then reports a frame
  // drawn with it. Each software frame costs seconds in CI, so no more than that.
  await nextFrames(page, 1);
  // drop the HUD's last counts: frameStats then waits for the next refresh
  await page.evaluate(() => document.getElementById('perf-hud')?.removeAttribute('data-calls'));
  const s = await frameStats(page);
  expect(s.calls, 'draw calls').toBeGreaterThan(0);
  expect(s.calls, 'draw calls').toBeLessThanOrEqual(budget.drawCalls);
  expect(s.tris, 'triangles').toBeLessThanOrEqual(budget.triangles);
}
