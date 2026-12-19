// A page clock a script drives, so the same build draws the same picture twice: until `hold()` the page runs normally;
// after it frames and timers come only from `step(n)`, 16 ms a frame, performance.now() stands still between them and
// Math.random starts from a fixed seed. A timer left on the real clock would draw its random numbers (a late sound) at
// any point of the sequence and change the next game's seed.
import type { Page } from '@playwright/test';

interface PageClock {
  hold(): void;
  step(n: number): Promise<void>;
  shown(): Promise<void>;
}
type W = Window & { __clock: PageClock; __reseed(): void };

/** Runs in the page before its scripts: Math.random counts from a fixed seed, again after each `__reseed()`. */
function installRandom(): void {
  let seed = 0;
  Object.assign(window, {
    __reseed() {
      seed = 1;
    },
  });
  Math.random = () => {
    // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Runs in the page before its scripts. */
function install(): void {
  const raf = window.requestAnimationFrame.bind(window);
  const now = performance.now.bind(performance);
  const realTimeout = window.setTimeout.bind(window);
  let held = false;
  let time = 0;
  let nextId = 1;
  let queue = new Map<number, FrameRequestCallback>();
  const requestAnimationFrame = (f: FrameRequestCallback): number => {
    const id = nextId++;
    queue.set(id, f);
    if (!held)
      raf((t) => {
        // a callback still waiting when the clock is held stays in the queue for step()
        if (!held && queue.delete(id)) f(t);
      });
    return id;
  };
  const timers = new Map<number, { due: number; run: () => void }>();
  const setTimeout = (f: (...a: unknown[]) => void, ms = 0, ...args: unknown[]): number => {
    const id = nextId++;
    const run = (): void => {
      if (timers.delete(id)) f(...args);
    };
    timers.set(id, { due: performance.now() + ms, run });
    if (!held) realTimeout(() => held || run(), ms);
    return id;
  };
  const clearTimeout = (id: number): boolean => timers.delete(id);
  const cancelAnimationFrame = (id: number): boolean => queue.delete(id);
  performance.now = () => (held ? time : now());
  const realFrame = (): Promise<unknown> => new Promise(raf);
  const frame = async (): Promise<void> => {
    const due = queue;
    queue = new Map();
    for (const f of due.values()) f(time);
    await realFrame(); // lets the GPU present the frame
  };
  const __clock: PageClock = {
    hold() {
      // how much of a wait is left depends on the load, so all of them end here
      for (const t of [...timers.values()]) t.run();
      // the same time on every run, later than any load takes: code that reads the absolute time repeats too
      time = 1_000_000;
      (window as unknown as W).__reseed();
      held = true;
    },
    async step(n) {
      for (let i = 0; i < n; i++) {
        time += 16; // whole ms: fractions would round differently and shift a sim step by a frame
        for (const t of [...timers.values()].sort((a, b) => a.due - b.due)) if (t.due <= time) t.run();
        await frame();
      }
    },
    async shown() {
      const { __dbg } = window as unknown as { __dbg?: { renderer: { backend: { device?: GPUDevice } } } };
      await __dbg?.renderer.backend.device?.queue.onSubmittedWorkDone();
      for (let i = 0; i < 3; i++) await realFrame();
    },
  };
  Object.assign(window, { requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, __clock });
}

export async function installClock(page: Page): Promise<void> {
  await page.addInitScript(installRandom);
  await page.addInitScript(install);
}
export const holdClock = (page: Page): Promise<void> => page.evaluate(() => (window as unknown as W).__clock.hold());
export const stepFrames = (page: Page, n: number): Promise<void> =>
  page.evaluate((n) => (window as unknown as W).__clock.step(n), n);
/** Waits until the held moment is on the screen: a slow frame can still be on the GPU when its step returns. */
export const lastFrameShown = (page: Page): Promise<void> =>
  page.evaluate(() => (window as unknown as W).__clock.shown());
