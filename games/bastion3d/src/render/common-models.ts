// Prepare the common models while the engine evaluates. No three runtime on this path.
import { MODEL_SOURCE, type ModelReader, modelReader } from '@wc3dev/render/model-reader';
import { NO_DRAW } from '../app/env.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { shellFiles } from './shell-files.ts';

MODEL_SOURCE.lend = shellFiles();

// a faction that loads its own models when a match or a lab page has it is left out of both lists (gltf.test.ts)
const files = import.meta.glob<string>(
  [
    '../assets/*/*.glb',
    '!../assets/canyon/*.glb',
    '!../assets/thornwood/*.glb',
    '!../assets/legion/*.glb',
    '!../assets/tide/*.glb',
    '!../assets/sky/*.glb',
    '!../assets/calamity/*.glb',
    '!../assets/arcane/*.glb',
  ],
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
);

export const commonModels = BUILDING_ASSETS ? Object.values(files) : [];
export let pendingModels: ModelReader | undefined;
export function startModels(): void {
  if (pendingModels || !commonModels.length) return;
  pendingModels = modelReader(!NO_DRAW);
  pendingModels.start(commonModels);
}
