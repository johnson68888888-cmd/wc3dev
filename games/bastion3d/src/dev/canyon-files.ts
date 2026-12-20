// Only the model-lab build asks the normal game worker pool to decode these extra files.
import { modelFiles } from '../render/gltf.ts';

const files = import.meta.glob<string>('./iron/*.glb', { eager: true, query: '?url', import: 'default' });

export function loadCanyonFiles(): void {
  modelFiles.start(Object.values(files));
}

export function canyonFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(files[`./iron/${key}.glb`]);
}
