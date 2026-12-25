// Models asked for after the boot loader has closed: one decoder batch per burst of requests, each file read once.
import { type ModelLoader, modelLoader } from '@wc3dev/render';
import { menuTurn } from '../app/engine-bridge.ts';

const pending = new Map<string, ReturnType<ModelLoader['load']>>();
let batch: ModelLoader | undefined;
export function burstFile(url: string): ReturnType<ModelLoader['load']> {
  const cached = pending.get(url);
  if (cached) return cached;
  if (!batch) {
    const group = modelLoader(() => import('./render.ts').then((m) => m.renderer), menuTurn);
    batch = group;
    queueMicrotask(() => {
      batch = undefined;
      void group.done().catch(console.error);
    });
  }
  const data = batch.load(url);
  pending.set(url, data);
  return data;
}
