// Both builds resolve the same compact, textured assets. The two contract rigs can load on a later map.
import { modelFiles } from '../render/gltf.ts';

const files = import.meta.glob<string>('../assets/canyon/*.glb', { eager: true, query: '?url', import: 'default' });
export const canyonUrl = (key: string): string => files[`../assets/canyon/${key}.glb`];
export function canyonFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(canyonUrl(key));
}
