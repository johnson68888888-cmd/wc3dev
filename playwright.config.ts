// Tests open the built single-file pages (run `npm run build` first). No GPU in CI / cloud: WebGL runs on SwiftShader.
// PW_CHROMIUM: optional path to a preinstalled Chromium. Performance tests are tagged @perf and only run with PERF=1.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testMatch: 'games/*/e2e/*.spec.ts',
  timeout: 600_000,
  // software WebGL is CPU-bound: parallel browsers only slow each other down until tests time out
  workers: 1,
  // tests are independent pages: CI shards (`--shard=i/3`) split by test, not by file
  fullyParallel: true,
  // CI only: the software GPU process of headless_shell now and then hangs mid-test (main thread blocked, browser
  // needs SIGKILL, no page error); a retry gets a fresh browser. Reported as flaky; real failures fail twice.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'line',
  grepInvert: process.env.PERF ? undefined : /@perf/,
  use: {
    viewport: { width: 1280, height: 800 },
    launchOptions: {
      executablePath: process.env.PW_CHROMIUM || undefined,
      args: process.env.PERF
        ? []
        : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
});
