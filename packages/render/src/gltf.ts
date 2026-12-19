// The page's one model loader: meshopt geometry and KTX2 textures, transcoded by workers straight to a GPU block
// format.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { type CompressedTexture, Mesh, Texture, type WebGPURenderer } from 'three/webgpu';

const FREED = new Uint8Array(0);

/** The GPU holds the blocks once uploaded: drop the page's copy, keep the level sizes three counts mips from. */
export function freeAfterUpload(tex: CompressedTexture): void {
  tex.onUpdate = () => {
    for (const level of tex.mipmaps) level.data = FREED;
    tex.onUpdate = null;
  };
}

/** Uploaded as each model lands: hundreds of MB in one frame would hold the page for seconds. */
function upload(renderer: WebGPURenderer, { scene }: GLTF): void {
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    for (const tex of Object.values(o.material))
      if (tex instanceof Texture && 'isCompressedTexture' in tex) {
        freeAfterUpload(tex as CompressedTexture);
        renderer.initTexture(tex);
      }
  });
}

export interface ModelLoader {
  load(url: string): Promise<GLTF>;
  /** Stops the transcoder workers; nothing loads after it. */
  done(): void;
}

/** Create one per page (each owns a worker pool); `renderer` must be initialised, it picks the block format. */
export function modelLoader(renderer: WebGPURenderer): ModelLoader {
  const ktx = new KTX2Loader().setWorkerLimit(Math.max(2, navigator.hardwareConcurrency >> 1)).detectSupport(renderer);
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  return {
    async load(url) {
      const model = await gltf.loadAsync(url);
      upload(renderer, model);
      return model;
    },
    done: () => void ktx.dispose(),
  };
}
