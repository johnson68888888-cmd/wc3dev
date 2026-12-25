// Load check of the desktop client on the real GPU: seconds from starting the exe to a usable launcher, and from the
// click on start to a drawn match. Builds an exe of its own under another identifier, so the player's saves, settings
// and shader cache stay untouched; its window closes by itself.
// Usage: npm run loadtime:client [-- --runs 2]   (needs a build of the page in src-tauri/web: npm run desktop)
import { execSync, spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { type Browser, chromium, type Page } from '@playwright/test';
import { matchStarted } from '../e2e-utils.ts';

const { values: o } = parseArgs({ options: { runs: { type: 'string', default: '2' } } });
const PORT = 9377;
const ID = 'com.wc3dev.bastion3d.loadtime';
/** ms at the launcher before the click of the rested start. */
const REST_MS = 8000;
/** ms of play before the client closes: its shader cache reaches the disk by then. */
const PLAY_MS = 2500;
const PORT_WAIT_MS = 40_000;
const tauri = path.resolve('games/bastion3d/src-tauri');
const own = mkdtempSync(path.join(tmpdir(), 'client-time-'));
const exe = path.join(own, 'client-time.exe');
const data = path.join(process.env.LOCALAPPDATA ?? own, ID);
const clean = (dir: string): void => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });

function build(): void {
  const { app } = JSON.parse(readFileSync(path.join(tauri, 'tauri.conf.json'), 'utf8'));
  // wry's own switches come first: naming any replaces them
  const wry = '--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection';
  const additionalBrowserArgs = `${wry} --remote-debugging-port=${PORT}`;
  const windows = [{ ...app.windows[0], title: 'client-time', additionalBrowserArgs }];
  const env = { ...process.env, TAURI_CONFIG: JSON.stringify({ identifier: ID, app: { windows } }) };
  execSync('cargo build --release --features tauri/custom-protocol', { cwd: tauri, stdio: 'inherit', env });
  copyFileSync(path.join(tauri, 'target/release/bastion3d-desktop.exe'), exe);
}

async function connect(): Promise<[Browser, Page]> {
  const until = performance.now() + PORT_WAIT_MS;
  while (true) {
    const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`).catch(() => null);
    const page = browser?.contexts()[0]?.pages()[0];
    if (browser && page) return [browser, page];
    if (performance.now() > until) throw new Error('the client opened no debugging port');
    await wait(50);
  }
}

type W = Window & {
  __ready?: boolean;
  __dbg: { renderer: { backend: { device: GPUDevice } } };
  __TAURI_INTERNALS__: { invoke(cmd: string): Promise<void> };
};

async function start(name: string, rest: number): Promise<void> {
  const t = performance.now();
  const client = spawn(exe, { stdio: 'ignore' });
  const gone = new Promise((r) => client.once('exit', r));
  const [browser, page] = await connect();
  await page.waitForFunction(() => (window as unknown as W).__ready);
  const open = performance.now() - t;
  await wait(rest);
  const t0 = await page.evaluate(() => {
    document.querySelector<HTMLElement>('#b-start')?.click();
    return performance.now();
  });
  await matchStarted(page);
  const t1 = await page.evaluate(async () => {
    await (window as unknown as W).__dbg.renderer.backend.device.queue.onSubmittedWorkDone();
    return performance.now();
  });
  console.log(`${name.padEnd(6)}  open ${(open / 1000).toFixed(2)} · load ${((t1 - t0) / 1000).toFixed(2)}`);
  await wait(PLAY_MS);
  // the answer never comes: the page goes with the client
  await page.evaluate(() => void (window as unknown as W).__TAURI_INTERNALS__.invoke('quit_app')).catch(() => {});
  await gone;
  await browser.close().catch(() => {});
  // WebView2 lets go of its folder a moment after the window
  await wait(PLAY_MS);
}

build();
for (let i = 0; i < Number(o.runs); i++) {
  clean(data);
  await start('first', 0);
  await start('later', 0);
  await start('later', 0);
  await start('rested', REST_MS);
}
clean(data);
clean(own);
process.exit(0);
