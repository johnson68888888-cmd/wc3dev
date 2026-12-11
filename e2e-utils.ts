// Shared Playwright helpers for game smoke tests.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, type Page } from '@playwright/test';

/** file:// URL of a built game page in <repo>/dist. */
export const distUrl = (name: string, hash = ''): string =>
  pathToFileURL(path.join(import.meta.dirname, 'dist', `${name}.html`)).href + hash;

/** Opens a built game and waits for its first frame (`runFrames` sets `window.__ready`). */
export async function openGame(page: Page, name: string, hash = ''): Promise<void> {
  await page.goto(distUrl(name, hash));
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
}

/** Waits until a match runs after 开始 / 继续: the launcher boots the 3D engine and builds the map lazily, so the
 *  click returns long before the game exists. */
export async function matchStarted(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const w = window as { __dbg?: { SESSION?: { started?: boolean } } };
      return w.__dbg?.SESSION?.started === true && !document.querySelector<HTMLDialogElement>('#menu')?.open;
    },
    null,
    { timeout: 120_000 },
  );
}

/** Fails loudly unless the page has a real (non-fallback) WebGPU adapter, and the PERF_ADAPTER one ("vendor arch")
 *  when that is set: PERF=1 runs must not measure SwiftShader. */
export async function expectRealGPU(page: Page): Promise<string> {
  const a = await page.evaluate(async () => {
    const ad = await navigator.gpu?.requestAdapter();
    return ad ? { vendor: ad.info.vendor, arch: ad.info.architecture, fallback: ad.info.isFallbackAdapter } : null;
  });
  expect(
    a,
    'no WebGPU adapter: is the realGPU launch preset (scripts/browser.ts) in use on a file:// page?',
  ).not.toBeNull();
  expect(a?.fallback, `fallback (software) WebGPU adapter: ${JSON.stringify(a)}`).toBe(false);
  const name = `${a?.vendor} ${a?.arch}`;
  // set by scripts/gate/remote.sh on GPU executors: a container that lost the device must not measure another adapter
  const want = process.env.PERF_ADAPTER;
  if (want) expect(name, `WebGPU adapter is not the executor's ${want}: ${JSON.stringify(a)}`).toBe(want);
  return name;
}

// what watchErrors collected per page (errors, and the last console messages of any kind), for timeout messages
const pageErrors = new WeakMap<Page, string[]>();
const pageConsole = new WeakMap<Page, string[]>();

/** Collects page errors, console errors and three.js warnings; blocks web fonts, so tests don't need the network. */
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

type PipelineDbg = {
  __dbg: { renderer: { _pipelines: { caches: Map<unknown, unknown> }; backend: Record<string, unknown> } };
  __pipelinesMade?: number;
};

/** One line per pipeline: material name or the attributes its vertex stage reads (to see which materials cost). */
function pipelineList(page: Page): Promise<string> {
  return page.evaluate(() => {
    type Stage = { name?: string; code?: string };
    type Pipe = { vertexProgram?: Stage; computeProgram?: Stage };
    const w = window as unknown as PipelineDbg;
    const pipes = [...(w.__dbg.renderer._pipelines.caches.values() as Iterable<Pipe>)];
    const attrs = (code = ''): string =>
      [...code.matchAll(/\bin\s+\w+\s+(\w+);|@location\(\d+\)\s+(\w+)\s*:/g)].map((m) => m[1] ?? m[2]).join(',');
    return pipes
      .map((p, i) => {
        const st = p.vertexProgram ?? p.computeProgram;
        const kind = p.computeProgram ? 'compute' : 'render';
        return `${i} ${kind} ${st?.name || '-'} [${attrs(st?.code)}] ${st?.code?.length}`;
      })
      .join('\n');
  });
}

/**
 * Expects the pipelines compiled at load to fit PIPELINE_BUDGET, then counts every pipeline compiled from now on
 * (three internals, read by tests only). The returned check fails if play compiled any: warmUp missed a variant, or
 * an object's pipeline was rebuilt (e.g. the scene's light set changed). The cache size alone misses rebuilds: three
 * releases the old pipeline first.
 */
export async function expectPipelines(page: Page): Promise<() => Promise<void>> {
  const atLoad = await page.evaluate(() => {
    const w = window as unknown as PipelineDbg;
    const be = w.__dbg.renderer.backend;
    const make = be.createRenderPipeline as (...a: unknown[]) => unknown;
    w.__pipelinesMade = 0;
    be.createRenderPipeline = (...a: unknown[]) => {
      w.__pipelinesMade = (w.__pipelinesMade ?? 0) + 1;
      return make.apply(be, a);
    };
    return w.__dbg.renderer._pipelines.caches.size;
  });
  if (process.env.BUDGET_LOG) console.log(`pipelines after load: ${atLoad}\n${await pipelineList(page)}`);
  expect(atLoad, 'pipelines after load').toBeLessThanOrEqual(PIPELINE_BUDGET);
  const made = (): Promise<number | undefined> =>
    page.evaluate(() => (window as unknown as PipelineDbg).__pipelinesMade);
  return async () => expect(await made(), 'pipelines compiled during play').toBe(0);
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

const within = <T>(ms: number, p: Promise<T>, late: T): Promise<T> =>
  Promise.race([p, new Promise<T>((r) => setTimeout(() => r(late), ms))]);

type Frame = { functionName: string; location: { scriptId: string; lineNumber: number; columnNumber?: number } };
/**
 * Reads where a stuck page's main thread is. The debugger is enabled up front (a busy page never handles that), and
 * a pause then interrupts running JS: a script loop shows its top frames (with the source there, as the page is
 * minified); no pause means the thread is blocked outside JS, e.g. in a GPU call.
 */
async function stackProbe(page: Page): Promise<{ read(): Promise<string>; close(): Promise<void> }> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Debugger.enable');
  const at = async ({ functionName, location: l }: Frame): Promise<string> => {
    const { scriptSource } = await cdp.send('Debugger.getScriptSource', { scriptId: l.scriptId });
    const line = scriptSource.split('\n')[l.lineNumber] ?? '';
    const col = l.columnNumber ?? 0;
    return `${functionName || '?'} @${l.lineNumber + 1}:${col} ${line.slice(Math.max(0, col - 40), col + 60)}`;
  };
  return {
    async read(): Promise<string> {
      const paused = new Promise<Frame[]>((r) => cdp.once('Debugger.paused', (e) => r(e.callFrames as Frame[])));
      void cdp.send('Debugger.pause');
      const frames = await within(10_000, paused, null);
      if (!frames) return 'none (no pause within 10 s: blocked outside JS)';
      return (await Promise.all(frames.slice(0, 6).map(at))).join(' <- ');
    },
    close: () => cdp.detach(),
  };
}

/** Draw calls and triangles of the last frame, from the perf HUD (the page must be opened with `#perf`). */
async function frameStats(page: Page, stack: () => Promise<string>): Promise<{ calls: number; tris: number }> {
  const hud = page.locator('#perf-hud[data-calls]');
  // the HUD refreshes on the next frame after 0.5 s; one software-rendered frame can take tens of seconds in CI
  await hud.waitFor({ timeout: 90_000 }).catch(async (e: Error) => {
    type Dbg = { __dbg?: { renderer?: { info?: { frame?: number } } } };
    const frame = await within<number | string | undefined>(
      10_000,
      page.evaluate(() => (window as Dbg).__dbg?.renderer?.info?.frame),
      '? (busy)',
    );
    const logs = JSON.stringify({ errors: pageErrors.get(page), console: pageConsole.get(page) });
    throw new Error(`${e.message}\nframes drawn: ${frame}; JS stack: ${await stack()}; page log: ${logs}`);
  });
  return { calls: Number(await hud.getAttribute('data-calls')), tris: Number(await hud.getAttribute('data-tris')) };
}

/** Draw calls and triangles of a frame drawn after this call (the page must be opened with `#perf`). */
export async function measureFrame(page: Page): Promise<{ calls: number; tris: number }> {
  const probe = await stackProbe(page);
  // one frame applies what the caller just changed (quality pin, spawns); the next HUD refresh then reports a frame
  // drawn with it. Each software frame costs seconds in CI, so no more than that.
  await nextFrames(page, 1);
  // drop the HUD's last counts: frameStats then waits for the next refresh
  await page.evaluate(() => document.getElementById('perf-hud')?.removeAttribute('data-calls'));
  const s = await frameStats(page, probe.read);
  await probe.close();
  return s;
}

/** Asserts that a frame drawn after this call is within `budget` and draws something. */
export async function expectInBudget(page: Page, budget: typeof BUDGET | typeof PHONE_BUDGET = BUDGET): Promise<void> {
  const s = await measureFrame(page);
  // the numbers for docs/STATUS.md's table
  if (process.env.BUDGET_LOG) console.log(`budget: ${s.calls} calls, ${(s.tris / 1e6).toFixed(2)} M triangles`);
  expect(s.calls, 'draw calls').toBeGreaterThan(0);
  expect(s.calls, 'draw calls').toBeLessThanOrEqual(budget.drawCalls);
  expect(s.tris, 'triangles').toBeLessThanOrEqual(budget.triangles);
}

/** WebGPU's default `maxSampledTexturesPerShaderStage`: a material over it fails to draw on devices at the default. */
const SAMPLED_TEXTURE_LIMIT = 16;
/**
 * Expects every material in the scene to sample at most SAMPLED_TEXTURE_LIMIT textures per stage, counted in the
 * WebGL 2 backend's shaders (cloud browsers have no WebGPU adapter to report the WGSL error).
 */
export async function expectSampledTextures(page: Page): Promise<void> {
  const over = await page.evaluate(async (limit) => {
    type Obj = { isMesh?: boolean; isPoints?: boolean; material: unknown; name: string };
    type Shaders = { vertexShader: string; fragmentShader: string };
    const d = (window as unknown as { __dbg: ShaderDbg }).__dbg;
    const objs: Obj[] = [];
    d.scene.traverse((o: Obj) => {
      if (o.isMesh || o.isPoints) objs.push(o);
    });
    const seen = new Set<unknown>();
    const bad: string[] = [];
    const samplers = (src: string): number => src.match(/uniform\s+(\w+\s+)?\w*sampler\w*/g)?.length ?? 0;
    for (const o of objs) {
      if (seen.has(o.material)) continue;
      seen.add(o.material);
      const s: Shaders = await d.renderer.debug.getShaderAsync(d.scene, d.camera, o);
      const n = Math.max(samplers(s.vertexShader), samplers(s.fragmentShader));
      if (n > limit) bad.push(`${o.name || 'unnamed'}: ${n}`);
    }
    return bad;
  }, SAMPLED_TEXTURE_LIMIT);
  expect(over, `materials sampling more than ${SAMPLED_TEXTURE_LIMIT} textures`).toEqual([]);
}
type ShaderDbg = {
  scene: { traverse(f: (o: never) => void): void };
  camera: unknown;
  renderer: { debug: { getShaderAsync(scene: unknown, camera: unknown, o: unknown): Promise<never> } };
};
