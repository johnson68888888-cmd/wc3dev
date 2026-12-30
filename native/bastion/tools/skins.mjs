// The web models' own surfaces, colour, relief, finish and light, as block-compressed files the card reads as they are.
// A file is its width and height in pixels (u32) and every level down to one pixel, BC7.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { geom } from '../../../experiments/godot-siege/baker.mjs';
import { basis } from './atlas-image.mjs';
import { masters } from './pigment.mjs';

const BC7 = 6;
const SLOTS = {
  '': (m) => m.pbrMetallicRoughness?.baseColorTexture,
  '-orm': (m) => m.pbrMetallicRoughness?.metallicRoughnessTexture,
  '-n': (m) => m.normalTexture,
  '-lit': (m) => m.emissiveTexture,
};
/**
 * What of the painting shines. `by`: weights of red, green, blue and of the brighter of green and blue; it shines
 * between the two `edge`s of that sum, where the brightest of `gate` · colour passes the second pair. `light`: by day,
 * and what night adds. `hue`: another light than the painted one, `wash`: one flat light.
 */
const NONE = [-2, -1];
const sky = (hue) => ({ by: [-1.1, 0, 1, 0], edge: [0.16, 0.42, ...NONE], gate: [0, 0, 0], light: [0.75, 1.1], hue });
const COURT = { by: [-0.92, 0, 1, 0], edge: [0.14, 0.4, 0.25, 0.6], gate: [0, 1, 1], light: [0.6, 0.9] };
const WARM = { by: [1, 0, -1.2, 0], edge: [0.42, 0.72, 0.5, 0.85], gate: [1, 0, 0], light: [0.6, 0.9] };
const vein = (by, edge) => ({ by, edge: [edge, edge + 0.21, ...NONE], gate: [0, 0, 0], light: [1.42, 0] });
const VIOLET = vein([0, -1.45, 1, 0], 0.2);
const RED = vein([1, 0, 0, -1.6], 0.2);
const AMBER = { ...vein([1, 0, -3, 0], 0.52), edge: [0.52, 0.73, 0.075, 0.31], gate: [0, 1, 0] };
const molten = (by, edge, wash) => ({ by, edge, gate: [1, 0, 0], light: [1, 0], wash });
const BLOOD = { ...molten([1, -1, 0, 0], [0.15, 0.38, 0.29, 0.7], [1, 0.015, 0.008]), light: [1.04, 0] };
const SOUL = {
  ...molten([0, -1, 1, 0], [0.04, 0.16, 0.12, 0.44], [0.56, 0.075, 1]),
  gate: [0, 0, 1],
  light: [1.04, 0],
};
const ACID = {
  ...molten([0, 1, -1, 0], [0.075, 0.35, 0.16, 0.49], [0.65, 1, 0.07]),
  gate: [0, 1, 0],
  light: [1.04, 0],
};
const SHINE = {
  'sky/U06': sky([1.5, 0.95, 0.25]),
  'sky/U07': sky([1.7, 0.5, 0.08]),
  'sky/U08': sky([0.95, 0.2, 1.7]),
  'thornwood/tomb-oak': vein([-1.65, 0, 0, 1], 0.115),
  'thornwood/web-spider': VIOLET,
  'thornwood/iron-stag-beetle': vein([0, 1, -1.1, 0], 0.2),
  'thornwood/tusk-boar': RED,
  'thornwood/crown-stag': RED,
  'thornwood/ivory-priestess#1': AMBER,
  'canyon/caldera': molten([1, -1.5, 0, 0], [0.1, 0.42, 0.28, 0.72], [1.85, 0.255, 0.015]),
  'legion/U04': BLOOD,
  'legion/F02': { ...molten([1, 0, -1, 0], [0.14, 0.39, 0.39, 0.88], [1, 0.28, 0.04]), light: [1.65, 0] },
  'legion/W03': BLOOD,
  'legion/F04': BLOOD,
  'legion/F06': SOUL,
  'legion/F08': ACID,
  'legion/U06': { ...molten([-1, 1, 0, 0], [0.12, 0.42, ...NONE], [0.05, 0.86, 1]), light: [1.04, 0] },
  'legion/E06': SOUL,
  'canyon/magma-colossus': molten([1, -1.6, 0, 0], [0.045, 0.22, 0.16, 0.74], [1.55, 0.24, 0.022]),
};
/** Embers instead of violet stones (games/bastion3d/src/arcane/mage-view.ts, piece.ts). */
const EMBERS = ['E02R', 'T02', 'W03', 'W06'];
function shine(url, part) {
  const [folder, name] = url.split('/');
  const own = SHINE[part ? `${url}#${part}` : url];
  if (own) return own;
  if (folder === 'sky') return sky();
  if (folder === 'arcane') return EMBERS.includes(name) ? WARM : COURT;
}
/** Roughness: its scale, how much metal takes from it, and the least there is. Metal: its scale. */
function finish(url, doc) {
  const [folder, name] = url.split('/');
  // Keep a broad response on woven, wooden and bony parts, with a narrower lobe on the metal inlays.
  if (folder === 'sky') return [1.16, 0.19, 0.38, 0.94];
  if (folder === 'arcane') return [1.17, 0.18, 0.38, 0.95];
  if (folder === 'tide') return [1.25, 0.22, 0.38, 0.94];
  if (url === 'legion/C02') return [1.63, 0.3, 0.53, 0.86];
  if (name === 'iron-stag-beetle') return [0.84, 0, 0.36, 1];
  if (name === 'caldera') return [1.26, 0.16, 0.51, 0.88];
  if (folder === 'legion' && name.startsWith('W')) return [1.22, 0.22, 0.35, 0.94];
  if (folder === 'calamity' && ['R24', 'R26'].includes(name)) return [1.15, 0.12, 0.31, 1];
  if (folder !== 'models') return [1.13, 0.15, 0.38, 0.94];
  return doc.normalTexture ? [1.09, 0.16, 0.32, 0.9] : [1.06, 0.24, 0.32, 0.88];
}
function image(b, doc, slot) {
  const at = 28 + b.readUInt32LE(12);
  const { source } = doc.textures[slot.index].extensions.KHR_texture_basisu;
  const view = doc.bufferViews[doc.images[source].bufferView];
  const from = at + (view.byteOffset ?? 0);
  const file = new basis.KTX2File(new Uint8Array(b.subarray(from, from + view.byteLength)));
  if (!file.isValid() || !file.startTranscoding()) throw Error('Unreadable texture');
  const size = [file.getWidth(), file.getHeight()];
  if (Math.max(...size) >> file.getLevels()) throw Error(`Incomplete picture of ${size}`);
  const head = Buffer.from(Uint32Array.from(size).buffer);
  const out = [head];
  for (let i = 0; i < file.getLevels(); i++) {
    const level = new Uint8Array(file.getImageTranscodedSizeInBytes(i, 0, 0, BC7));
    if (!file.transcodeImage(level, i, 0, 0, BC7, 0, -1, -1)) throw Error('Could not decode a picture');
    out.push(level);
  }
  file.close();
  file.delete();
  return Buffer.concat(out);
}
/** Writes the surfaces of one part of a model file as `key`. False when that part is only painted by its vertices. */
export function skin(url, key, dst, part = 0) {
  const b = read(`games/bastion3d/src/assets/${url}.glb`);
  const doc = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  const m = doc.materials[doc.meshes.flatMap((o) => o.primitives)[part].material];
  if (!SLOTS[''](m)) return false;
  const row = { finish: finish(url, m) };
  for (const [kind, pick] of Object.entries(SLOTS)) {
    const slot = pick(m);
    if (!slot) continue;
    // The staging pass packs the matching master. A lower-resolution fallback could overwrite a fresh bake.
    if (!masters.has(key + kind)) write(`${dst + key + kind}.bc7`, image(b, doc, slot));
    if (kind === '-n') row.relief = true;
    if (kind === '-lit') row.lit = true;
  }
  const light = shine(url, part);
  if (light) row.shine = light;
  geom[key].skin = row;
  return true;
}
