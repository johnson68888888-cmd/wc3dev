// Playwright wraps the live worker port, keeping the simulation and its bundle free of instrumentation.
import type { Page } from '@playwright/test';

type Work = { start: number; picture: number; end: number };
interface Probe {
  onmessage: (event: MessageEvent) => void;
  postMessage: (body: { type: string }, options?: StructuredSerializeOptions) => void;
  finish?: () => { origin: number; spans: Work[] };
}

function observeTurns(): boolean {
  const w = self as unknown as Probe;
  const handle = w.onmessage;
  if (!handle?.toString().includes('picture')) return false;
  const send = w.postMessage;
  const spans: Work[] = [];
  let picture = 0;
  w.postMessage = (body, options) => {
    send.call(w, body, options);
    if (body.type === 'picture') picture = performance.now();
  };
  w.onmessage = (e) => {
    const start = performance.now();
    picture = 0;
    handle.call(w, e);
    if (picture) spans.push({ start, picture, end: e.data.checkpoint ? performance.now() : picture });
  };
  w.finish = () => {
    w.onmessage = handle;
    w.postMessage = send;
    delete w.finish;
    return { origin: performance.timeOrigin, spans };
  };
  return true;
}

type Collect = () => Promise<{ origin: number; spans: Work[] }>;
export async function observeBattle(page: Page): Promise<Collect | undefined> {
  for (const worker of page.workers()) {
    if (await worker.evaluate(observeTurns)) {
      return () =>
        worker.evaluate(() => {
          const data = (self as unknown as Probe).finish?.();
          if (!data) throw Error('Missing battle worker timer');
          return data;
        });
    }
  }
  return undefined;
}
