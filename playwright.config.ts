// Tests open the built pages (run `npm run build` first). No GPU in CI / cloud: WebGL runs on SwiftShader,
// one browser at a time. A local machine with a GPU runs several real-GPU browsers in parallel; SOFT_GL=1 runs it as CI
// does.
// PW_CHROMIUM: optional path to a preinstalled Chromium. Performance tests are tagged @perf and only run with PERF=1.
import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import { realGPU, softGL } from './scripts/browser.ts';

/** A GPU to drive: any desktop; Linux only with a render node (cloud sessions have none). */
const hasGPU = process.platform !== 'linux' || existsSync('/dev/dri/renderD128');
/** A real GPU: always for PERF=1, and for local runs that have one unless SOFT_GL=1. */
const gpu = !!process.env.PERF || (!process.env.CI && !process.env.SOFT_GL && hasGPU);

const LONG =
  'games/*/e2e/{determinism-battle-recovery,ui-shots,ui-audit,ui-scale,hero-stats,save,sites,smoke,leak,lobby}.spec.ts';

export default defineConfig({
  // the longest tests start first: started last, one of them alone keeps the run going
  projects: [
    { name: 'long', testMatch: LONG },
    { name: 'rest', testMatch: 'games/*/e2e/*.spec.ts', testIgnore: LONG },
  ],
  timeout: 600_000,
  // software WebGL is CPU-bound: parallel browsers only slow each other down until tests time out
  workers: gpu && !process.env.PERF ? 6 : 1,
  fullyParallel: true,
  // CI only: the software GPU process of headless_shell now and then hangs mid-test (main thread blocked, browser
  // needs SIGKILL, no page error); a retry gets a fresh browser. Reported as flaky; real failures fail twice.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'line',
  grepInvert: process.env.PERF ? undefined : /@perf/,
  use: {
    viewport: { width: 1280, height: 800 },
    launchOptions: gpu ? realGPU : softGL,
  },
});
