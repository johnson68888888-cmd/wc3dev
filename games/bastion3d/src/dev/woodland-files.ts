// Imported only by model-lab. The normal match never imports the trial rigs or sends them to the workers.
import { modelFiles } from '../render/gltf.ts';

const forest = import.meta.glob<string>('./thornwood/*.glb', { eager: true, query: '?url', import: 'default' });
const shadows = import.meta.glob<string>('./thornwood/*.lod', { eager: true, query: '?url', import: 'default' });
const masters = import.meta.glob<string>('./neutral-originals/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const woodlandShadow = (key: string): string => shadows[`./thornwood/${key}.lod`];
export function originalFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(masters[`./neutral-originals/${key}.glb`]);
}

export function startWoodland(): void {
  modelFiles.start([...Object.values(forest), ...Object.values(masters)]);
}

export function woodlandFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(forest[`./thornwood/${key}.glb`]);
}
