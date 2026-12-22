// Open one decoder batch per burst of first sightings. The boot loader has already closed by then.
import { type ModelLoader, modelLoader } from '@wc3dev/render';
import { menuTurn } from '../app/engine-bridge.ts';
import { renderer } from '../render/render.ts';

const files = import.meta.glob<string>('../assets/legion/*.glb', { eager: true, query: '?url', import: 'default' });
const pending = new Map<string, ReturnType<ModelLoader['load']>>();
let batch: ModelLoader | undefined;
export function legionFile(id: string): ReturnType<ModelLoader['load']> {
  const cached = pending.get(id);
  if (cached) return cached;
  if (!batch) {
    const group = modelLoader(async () => renderer, menuTurn);
    batch = group;
    queueMicrotask(() => {
      batch = undefined;
      void group.done().catch(console.error);
    });
  }
  const data = batch.load(files[`../assets/legion/${id}.glb`]);
  pending.set(id, data);
  return data;
}
