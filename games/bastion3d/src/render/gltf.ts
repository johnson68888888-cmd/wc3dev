// The game's shared model loader. It starts reading at once and waits for nothing, so it runs before the renderer.
import { MODEL_SOURCE, modelLoader } from '@wc3dev/render';
import { menuTurn } from '../app/engine-bridge.ts';
import { NO_DRAW } from '../app/env.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { burstFile } from './burst-files.ts';
import { scriptFile } from './script-files.ts';

// a faction that loads its own models when a match or a lab page has it is left out of both lists
const files = import.meta.glob<string>(
  [
    '../assets/*/*.glb',
    '!../assets/canyon/*.glb',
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

if (import.meta.env.MODE === 'model-lab') MODEL_SOURCE.find = scriptFile;
const boot = modelLoader(() => import('./render.ts').then((m) => m.renderer), menuTurn, !NO_DRAW);
/** The lab reads its other pages' models long after the boot. */
let closed = false;
export const modelFiles =
  import.meta.env.MODE === 'model-lab'
    ? {
        load: (url: string) => (closed ? burstFile(url) : boot.load(url)),
        start: boot.start,
        done: () =>
          boot.done().finally(() => {
            closed = true;
          }),
      }
    : boot;
// every match needs the common set, and the modules that use them run one after another
if (BUILDING_ASSETS) modelFiles.start(Object.values(files));

const lods = import.meta.glob<string>(
  [
    '../assets/*/*.lod',
    '!../assets/legion/*.lod',
    '!../assets/tide/*.lod',
    '!../assets/sky/*.lod',
    '!../assets/calamity/*.lod',
    '!../assets/arcane/*.lod',
  ],
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
);
const read = async (url: string): Promise<ArrayBuffer> => {
  const from = await (MODEL_SOURCE.find?.(url) ?? url);
  return (await fetch(from)).arrayBuffer();
};
const lodFiles = new Map(BUILDING_ASSETS ? Object.values(lods).map((url) => [url, read(url)]) : []);
/** The bytes of a model's `.lod` file. */
export const lodFile = (url: string): Promise<ArrayBuffer> => lodFiles.get(url) ?? read(url);
