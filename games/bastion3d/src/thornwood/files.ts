// Field actors and buildings load by map. Only the stag needs the thorn props.
import type { ModelLoader } from '@wc3dev/render';
import { NO_DRAW } from '../app/env.ts';
import { STAG } from '../data/lords.ts';

const files = import.meta.glob<string>('../assets/thornwood/props/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});
const shadows = import.meta.glob<string>('../assets/thornwood/*.lod', {
  eager: true,
  query: '?url',
  import: 'default',
});
const field = import.meta.glob<string>('../assets/thornwood/*.glb', { eager: true, query: '?url', import: 'default' });
export const forestUrl = (key: string): string => field[`../assets/thornwood/${key}.glb`];
export const forestLod = (key: string): string => shadows[`../assets/thornwood/${key}.lod`];
export const stagUrl = forestUrl(STAG);
export const stagShadow = forestLod(STAG);

export function startForest(loader: ModelLoader): void {
  loader.start([...Object.values(field), ...Object.values(files)]);
}
export function startStag(loader: ModelLoader): void {
  if (!NO_DRAW) loader.start([stagUrl, ...Object.values(files)]);
}

export function thornFile(loader: ModelLoader, key: string): ReturnType<ModelLoader['load']> {
  return loader.load(files[`../assets/thornwood/props/${key}.glb`]);
}
