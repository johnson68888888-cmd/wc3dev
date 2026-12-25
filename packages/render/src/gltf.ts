// The page's one model loader: workers read the files, unpack the KTX2 textures to BC7 and send the geometry first. A
// model is handed over before its textures are ready: geometry, materials and shaders need their sizes only.
import transcoderUrl from 'three/addons/libs/basis/basis_transcoder.wasm?url';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  CompressedTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBA_BPTC_Format,
  SkinnedMesh,
  type Texture,
  type WebGPURenderer,
} from 'three/webgpu';
import { WHITE } from './blank-maps.ts';
import type { FromModelWorker, TextureSize, ToModelWorker } from './gltf-worker.ts';
import ModelWorker from './gltf-worker.ts?worker&inline';

// the loader's own pass over every weight: they are stored summing to 1 (bastion3d's assets test holds them to it)
SkinnedMesh.prototype.normalizeSkinWeights = () => {};

const BASISU = 'KHR_texture_basisu';
/** More would take the cores from the shaders compiling meanwhile and slow the load down (measured 2 to 14). */
const WORKERS = 4;
const FREED = new Uint8Array(0);

/** The GPU holds the blocks once uploaded: drop the page's copy, keep the level sizes three counts mips from. */
export function freeAfterUpload(tex: CompressedTexture): void {
  tex.onUpdate = () => {
    for (const level of tex.mipmaps) level.data = FREED;
    tex.onUpdate = null;
  };
}

/** A texture of this size with its blocks still missing: three makes the GPU texture and skips the upload. */
export function emptyTexture({ width, height, levels }: TextureSize): CompressedTexture {
  const mips = Array.from({ length: levels }, (_, i) => ({
    data: FREED,
    width: Math.max(1, width >> i),
    height: Math.max(1, height >> i),
  }));
  const tex = new CompressedTexture(mips, width, height, RGBA_BPTC_Format);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = false;
  tex.source.dataReady = false;
  tex.needsUpdate = true;
  return tex;
}

/** Set before the first model is read by a page that cannot fetch its files, or only slowly: `find` gives a URL it can
 *  fetch instead, `lend` the bytes themselves, which are gone when `use` returns. */
export const MODEL_SOURCE: {
  find?: (url: string) => Promise<string>;
  lend?: (url: string, use: (bytes: ArrayBuffer) => void) => Promise<void>;
} = {};

/** One file on its way through a worker. */
interface Job {
  open(model: ArrayBuffer, sizes: TextureSize[]): void;
  fill(image: number, levels: Uint8Array<ArrayBuffer>[]): Promise<void>;
  fail(error: Error): void;
}

/** The workers and the files each is reading. */
function pool(size: number, unpack: boolean): { read(url: string, job: Job): void; stop(): void } {
  const jobs = new Map<number, Job>();
  let next = 0;
  let reading = 0;
  const onmessage = ({ data }: MessageEvent<FromModelWorker>): void => {
    const job = jobs.get(data.id);
    const last = ('model' in data || 'error' in data) && --reading === 0;
    if (last && unpack) for (const w of workers) post(w, { textures: true });
    if ('model' in data) job?.open(data.model, data.sizes);
    else if ('levels' in data) void job?.fill(data.image, data.levels);
    else job?.fail(new Error(data.error));
  };
  const workers = Array.from({ length: size }, () => Object.assign(new ModelWorker(), { onmessage }));
  const post = (worker: Worker | undefined, message: ToModelWorker): void => worker?.postMessage(message);
  void fetch(transcoderUrl)
    .then((r) => r.arrayBuffer())
    .then((bytes) => WebAssembly.compile(bytes))
    .then((wasm) => {
      for (const worker of workers) post(worker, { wasm });
    });
  return {
    read(url, job) {
      const id = next++;
      reading++;
      jobs.set(id, job);
      // a data URL of many MB is whole already, and slow to go over
      const full = (from: string) => (from.startsWith('data:') ? from : new URL(from, location.href).href);
      const send = (from: string | ArrayBuffer) =>
        post(workers[id % size], { id, file: typeof from === 'string' ? full(from) : from });
      const fail = (e: Error) => job.fail(e);
      const { find, lend } = MODEL_SOURCE;
      if (lend) void lend(url, send).catch(fail);
      else if (find) void find(url).then(send, fail);
      else send(url);
    },
    stop() {
      for (const worker of workers) worker.terminate();
      jobs.clear();
    },
  };
}

/** A model without a map of its light gets a white one, which changes nothing: with and without were two shaders. */
function fillMaps({ scene }: GLTF): void {
  scene.traverse((o) => {
    const mat = o instanceof Mesh && o.material;
    if (mat instanceof MeshStandardMaterial && mat.map) mat.emissiveMap ??= WHITE;
  });
}

/** The model's own map of its light, if it came with one. */
export const lightMap = (m: MeshStandardMaterial): Texture | null => (m.emissiveMap === WHITE ? null : m.emissiveMap);

async function parse(model: ArrayBuffer, textures: CompressedTexture[]): Promise<GLTF> {
  const loader = new GLTFLoader().register(({ json }) => ({
    name: BASISU,
    loadTexture: (i) => Promise.resolve(textures[json.textures[i].extensions[BASISU].source] as CompressedTexture),
  }));
  const gltf = await loader.parseAsync(model, '');
  fillMaps(gltf);
  return gltf;
}

export interface ModelLoader {
  /** Resolves with the textures still empty: draw for the player only after `done`. One file gives one model: every
   *  caller gets the same objects. */
  load(url: string): Promise<GLTF>;
  /** Reads these ahead of the code that asks for them, all at once: each `load` then gets the one under way. */
  start(urls: readonly string[]): void;
  /** Waits for every texture to be on the GPU, then stops the workers: a later `load` of a new file fails. */
  done(): Promise<void>;
}

/** Create one per page (each owns a worker pool), before the renderer exists: the files are read while it starts.
 *  `turn` is awaited before each texture upload: yield there while something else must stay smooth or go first. A page
 *  that never draws passes `textures` false: they stay empty and `done` never resolves. */
export function modelLoader(
  renderer: () => Promise<WebGPURenderer>,
  turn: (texture: CompressedTexture) => Promise<void>,
  textures = true,
): ModelLoader {
  let workers: ReturnType<typeof pool> | null = null;
  const opened = new Map<string, Promise<GLTF>>();
  const filled: Promise<void>[] = [];
  let closed = false;
  const open = (url: string): Promise<GLTF> => {
    if (closed) return Promise.reject(new Error(`This loader is done, open a new one for ${url}`));
    const model = Promise.withResolvers<GLTF>();
    const full = Promise.withResolvers<void>();
    filled.push(full.promise);
    let empty: CompressedTexture[] = [];
    let missing = 0;
    workers ??= pool(WORKERS, textures);
    workers.read(url, {
      open(bytes, sizes) {
        empty = sizes.map(emptyTexture);
        missing = sizes.length;
        if (!missing) full.resolve();
        model.resolve(parse(bytes, empty));
      },
      // each uploads as it lands: hundreds of MB in one frame would hold the page for seconds
      async fill(image, levels) {
        const tex = empty[image] as CompressedTexture;
        const gpu = await renderer();
        await turn(tex);
        for (const [i, level] of tex.mipmaps.entries()) level.data = levels[i] as Uint8Array<ArrayBuffer>;
        freeAfterUpload(tex);
        tex.source.dataReady = true;
        tex.needsUpdate = true;
        gpu.initTexture(tex);
        if (--missing === 0) full.resolve();
      },
      fail(error) {
        model.reject(error);
        full.reject(error);
      },
    });
    return model.promise;
  };
  const load = (url: string): Promise<GLTF> => {
    const model = opened.get(url) ?? open(url);
    opened.set(url, model);
    return model;
  };
  return {
    load,
    start(urls) {
      for (const url of urls) void load(url);
    },
    async done() {
      await Promise.all(filled);
      closed = true;
      workers?.stop();
    },
  };
}
