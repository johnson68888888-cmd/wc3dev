// The page's one model loader: workers read the files, unpack the KTX2 textures to BC7 and send the geometry first. A
// model is handed over before its textures are ready: geometry, materials and shaders need their sizes only.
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
import type { TextureSize } from './gltf-worker.ts';
import { type ModelReader, modelReader } from './model-reader.ts';

export { MODEL_SOURCE } from './model-reader.ts';

// the loader's own pass over every weight: they are stored summing to 1 (bastion3d's assets test holds them to it)
SkinnedMesh.prototype.normalizeSkinWeights = () => {};

const BASISU = 'KHR_texture_basisu';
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
 *  that never draws passes `textures` false: they stay empty and `done` never resolves.
 *  `assemble` lets a menu spread already decoded scenes over several frames. */
export function modelLoader(
  renderer: () => Promise<WebGPURenderer>,
  turn: (texture: CompressedTexture) => Promise<void>,
  textures = true,
  ahead?: ModelReader,
  assemble?: () => Promise<void>,
): ModelLoader {
  let workers = ahead;
  const opened = new Map<string, Promise<GLTF>>();
  const filled: Promise<void>[] = [];
  let closed = false;
  const open = (url: string): Promise<GLTF> => {
    if (closed) return Promise.reject(new Error(`This loader is done, open a new one for ${url}`));
    const model = Promise.withResolvers<GLTF>();
    const full = Promise.withResolvers<void>();
    filled.push(full.promise);
    // Preloads can fail before the scene awaits them. The original promises still reject for load and done.
    void full.promise.catch(() => {});
    void model.promise.catch(full.reject);
    let empty: CompressedTexture[] = [];
    let missing = 0;
    workers ??= modelReader(textures);
    workers.read(url, {
      open(bytes, sizes) {
        empty = sizes.map(emptyTexture);
        missing = sizes.length;
        if (!missing) full.resolve();
        model.resolve(assemble ? assemble().then(() => parse(bytes, empty)) : parse(bytes, empty));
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
      try {
        await Promise.all(filled);
      } finally {
        closed = true;
        workers?.stop();
      }
    },
  };
}
