// Imported only by model-lab. The normal match never imports the trial rigs or sends them to the workers.
import { modelFiles } from '../render/gltf.ts';

const forest = import.meta.glob<string>('./thornwood/*.glb', { eager: true, query: '?url', import: 'default' });
export function startWoodland(): void {
  modelFiles.start(Object.values(forest));
}

export function woodlandFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(forest[`./thornwood/${key}.glb`]);
}
