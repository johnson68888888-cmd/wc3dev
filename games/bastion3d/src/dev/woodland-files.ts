// Imported only by model-lab. The normal match never imports these rigs or sends them to the workers; the
// crowned stag, who is in it, has his own files.
import { STAG } from '../data/lords.ts';
import { modelFiles } from '../render/gltf.ts';
import { stagShadow, stagUrl, startStag } from '../thornwood/files.ts';

const forest = import.meta.glob<string>('./thornwood/*.glb', { eager: true, query: '?url', import: 'default' });
const shadows = import.meta.glob<string>('./thornwood/*.lod', { eager: true, query: '?url', import: 'default' });
const masters = import.meta.glob<string>('./neutral-originals/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});
const props = import.meta.glob<string>('./thornwood/props/*.glb', { eager: true, query: '?url', import: 'default' });
export const woodlandShadow = (key: string): string => (key === STAG ? stagShadow : shadows[`./thornwood/${key}.lod`]);
export function originalFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(masters[`./neutral-originals/${key}.glb`]);
}

export function startWoodland(): void {
  startStag(modelFiles);
  modelFiles.start([...Object.values(forest), ...Object.values(masters), ...Object.values(props)]);
}

export function woodlandFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(key === STAG ? stagUrl : forest[`./thornwood/${key}.glb`]);
}

/** A solid piece thrown or raised by the effects. */
export function propFile(key: string): ReturnType<typeof modelFiles.load> {
  return modelFiles.load(props[`./thornwood/props/${key}.glb`]);
}
