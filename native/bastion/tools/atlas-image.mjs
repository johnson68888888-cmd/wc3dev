// Read a packed model's own textures. Animals whose fur was unwrapped again no longer match the source painting.
import { execFileSync } from 'node:child_process';
import { readFileSync as read } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const lib = 'three/examples/jsm/libs/basis/basis_transcoder';
// The transcoder is a plain script inside an ES module package, so neither import nor require can load it.
const load = new Function('require', '__dirname', `${read(req.resolve(`${lib}.js`), 'utf8')}\nreturn BASIS;`);
export const basis = await load(req, '.')({ wasmBinary: read(req.resolve(`${lib}.wasm`)) });
basis.initializeBasis();
const RGBA32 = 13;

export const REWRAPPED = new Set(['wolf', 'bear', 'caravan-yak', 'tusk-boar']);
const SLOTS = {
  '': (m) => m.pbrMetallicRoughness.baseColorTexture,
  '-n': (m) => m.normalTexture,
  '-orm': (m) => m.pbrMetallicRoughness.metallicRoughnessTexture,
};
export function packedImage(glb, kind, out, size) {
  const b = read(glb);
  const json = b.readUInt32LE(12);
  const doc = JSON.parse(b.subarray(20, 20 + json));
  const slot = SLOTS[kind](doc.materials[0]).index;
  const view = doc.bufferViews[doc.images[doc.textures[slot].extensions.KHR_texture_basisu.source].bufferView];
  const at = 28 + json + (view.byteOffset ?? 0);
  const file = new basis.KTX2File(new Uint8Array(b.subarray(at, at + view.byteLength)));
  if (!file.isValid() || !file.startTranscoding()) throw Error(`Unreadable texture in ${glb}`);
  const w = file.getWidth();
  const h = file.getHeight();
  const rgba = new Uint8Array(file.getImageTranscodedSizeInBytes(0, 0, 0, RGBA32));
  if (!file.transcodeImage(rgba, 0, 0, 0, RGBA32, 0, -1, -1)) throw Error(`Could not decode ${glb}`);
  file.close();
  file.delete();
  const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', 'pipe:0'];
  const fit = ['-vf', `scale=${size}:${size}:flags=lanczos,format=rgb24`, '-frames:v', '1', out];
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...raw, ...fit], { input: rgba, windowsHide: true });
}
