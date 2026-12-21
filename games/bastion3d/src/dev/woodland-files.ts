// Preview props, originals and the shared Thornwood field models.
import { modelFiles } from '../render/gltf.ts';
import { forestLod, forestUrl, startForest } from '../thornwood/files.ts';

const forest = import.meta.glob<string>('./thornwood/*.glb', { eager: true, query: '?url', import: 'default' });
const shadows = import.meta.glob<string>('./thornwood/*.lod', { eager: true, query: '?url', import: 'default' });
const masters = import.meta.glob<string>('./neutral-originals/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});
const props = import.meta.glob<string>('./thornwood/props/*.glb', { eager: true, query: '?url', import: 'default' });
export const woodlandShadow = (key: string): string => forestLod(key) ?? shadows[`./thornwood/${key}.lod`];
export function originalFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(masters[`./neutral-originals/${key}.glb`]);
}

export function startWoodland(): void {
  startForest(modelFiles);
  modelFiles.start([...Object.values(forest), ...Object.values(masters), ...Object.values(props)]);
}

export function woodlandFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(forestUrl(key) ?? forest[`./thornwood/${key}.glb`]);
}

/** A solid piece thrown or raised by the effects. */
export function propFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(props[`./thornwood/props/${key}.glb`]);
}
