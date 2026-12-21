// The crowned stag's model, its coarse shadow twin and his thorns: loaded with the first map he lives on.
import type { ModelLoader } from '@wc3dev/render';
import { NO_DRAW } from '../app/env.ts';
import { STAG } from '../data/lords.ts';

const files = import.meta.glob<string>('../assets/thornwood/**/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});
const shadows = import.meta.glob<string>('../assets/thornwood/*.lod', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const stagUrl = files[`../assets/thornwood/${STAG}.glb`];
export const stagShadow = shadows[`../assets/thornwood/${STAG}.lod`];

export function startStag(loader: ModelLoader): void {
  if (!NO_DRAW) loader.start(Object.values(files));
}

export function thornFile(loader: ModelLoader, key: string): ReturnType<ModelLoader['load']> {
  return loader.load(files[`../assets/thornwood/props/${key}.glb`]);
}
