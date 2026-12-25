// Reads models off the main thread: hands over each one's geometry as soon as it is here, then its textures as BC7.
// Receiving, unpacking and parsing the files on the page would hold it for longer than building the geometry does.
import BASIS, { type Basis } from 'three/addons/libs/basis/basis_transcoder.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { splitGlb } from './glb-split.ts';

const BC7 = 7;

export interface TextureSize {
  width: number;
  height: number;
  levels: number;
}
/**
 * To the worker: the compiled transcoder once, the files it reads (their bytes or a URL), and `textures` once no worker
 * has one to read.
 */
export type ToModelWorker =
  { wasm: WebAssembly.Module } | { id: number; file: string | ArrayBuffer } | { textures: true };
/** From the worker: a model with its texture sizes, later the levels of one texture at a time. */
export type FromModelWorker =
  | { id: number; model: ArrayBuffer; sizes: TextureSize[] }
  | { id: number; image: number; levels: Uint8Array<ArrayBuffer>[] }
  | { id: number; error: string };

const basis = Promise.withResolvers<Basis>();
/** Transcoding would take the cores from the files still on their way, in this worker and in the others. */
const waiting: (() => void)[] = [];

const send = (message: FromModelWorker, transfer: Transferable[] = []): void => self.postMessage(message, { transfer });

/** KTX2 header: width, height at byte 20, level count at byte 40. */
function sizeOf(ktx2: Uint8Array): TextureSize {
  const head = new DataView(ktx2.buffer, ktx2.byteOffset);
  return { width: head.getUint32(20, true), height: head.getUint32(24, true), levels: head.getUint32(40, true) };
}

function transcode({ KTX2File }: Basis, ktx2: Uint8Array): Uint8Array<ArrayBuffer>[] {
  const file = new KTX2File(ktx2);
  try {
    if (!file.isValid() || !file.startTranscoding()) throw new Error('unreadable KTX2 texture');
    return Array.from({ length: file.getLevels() }, (_, level) => {
      const out = new Uint8Array(file.getImageTranscodedSizeInBytes(level, 0, 0, BC7));
      if (!file.transcodeImage(out, level, 0, 0, BC7, 0, -1, -1)) throw new Error('KTX2 transcoding failed');
      return out;
    });
  } finally {
    file.close();
    file.delete();
  }
}

async function fetched(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
}

async function read(id: number, file: string | ArrayBuffer): Promise<void> {
  const bytes = typeof file === 'string' ? await fetched(file) : file;
  await MeshoptDecoder.ready;
  const { model, images } = splitGlb(bytes, MeshoptDecoder.decodeGltfBuffer);
  const turn = new Promise<void>((resolve) => waiting.push(resolve));
  send({ id, model, sizes: images.map(sizeOf) }, [model]);
  await turn;
  const transcoder = await basis.promise;
  for (const [image, ktx2] of images.entries()) {
    const levels = transcode(transcoder, ktx2);
    send(
      { id, image, levels },
      levels.map((l) => l.buffer),
    );
  }
}

self.onmessage = ({ data }: MessageEvent<ToModelWorker>): void => {
  if ('textures' in data) {
    for (const go of waiting.splice(0)) go();
    return;
  }
  if ('wasm' in data) {
    void BASIS({
      instantiateWasm: (imports, done) => {
        void WebAssembly.instantiate(data.wasm, imports).then(done);
        return {};
      },
    }).then((transcoder) => {
      transcoder.initializeBasis();
      basis.resolve(transcoder);
    });
    return;
  }
  read(data.id, data.file).catch((e: unknown) => send({ id: data.id, error: String(e) }));
};
