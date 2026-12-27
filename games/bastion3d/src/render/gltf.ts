// The game's shared model loader. It starts reading at once and waits for nothing, so it runs before the renderer.
import { MODEL_SOURCE, modelLoader } from '@wc3dev/render';
import { menuTurn } from '../app/engine-bridge.ts';
import { NO_DRAW } from '../app/env.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { burstFile } from './burst-files.ts';
import { commonModels, pendingModels } from './common-models.ts';

const boot = modelLoader(
  () => import('./render.ts').then((m) => m.renderer),
  (texture) => import('./texture-queue.ts').then((m) => m.textureTurn(texture)),
  !NO_DRAW,
  pendingModels,
  menuTurn,
);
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
modelFiles.start(commonModels);

const lods = import.meta.glob<string>(
  [
    '../assets/*/*.lod',
    '!../assets/canyon/*.lod',
    '!../assets/thornwood/*.lod',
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
  let own = new ArrayBuffer(0);
  if (MODEL_SOURCE.lend) {
    await MODEL_SOURCE.lend(url, (bytes) => {
      own = bytes.slice(0);
    });
    return own;
  }
  const from = await (MODEL_SOURCE.find?.(url) ?? url);
  return (await fetch(from)).arrayBuffer();
};
const lodFiles = new Map(BUILDING_ASSETS ? Object.values(lods).map((url) => [url, read(url)]) : []);
/** The bytes of a model's `.lod` file. */
export const lodFile = (url: string): Promise<ArrayBuffer> => lodFiles.get(url) ?? read(url);
