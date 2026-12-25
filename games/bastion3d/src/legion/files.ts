// The legion's models, each fetched at first sight: the boot loader has already closed by then.
import type { ModelLoader } from '@wc3dev/render';
import { burstFile } from '../render/burst-files.ts';

const files = import.meta.glob<string>('../assets/legion/*.glb', { eager: true, query: '?url', import: 'default' });
export const legionFile = (id: string): ReturnType<ModelLoader['load']> =>
  burstFile(files[`../assets/legion/${id}.glb`]);
export const legionIds: readonly string[] = Object.keys(files).map((f) => f.slice(f.lastIndexOf('/') + 1, -4));
