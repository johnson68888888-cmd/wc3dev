// Shared by the portable catalogue and the batch packer. Master meshes and material tiles stay intact.
import { bakeNormals } from './bake-detail.mjs';
import { sharp } from './deps.mjs';
import { reduceNeutral } from './reduce-neutral.mjs';

const guardian = (key) => ['caldera', 'magma-colossus'].includes(key);

// Keep all animation nodes. Only weighted joints need a shader matrix, so both Tripo rigs fit the hero palette.
function compactPalette(doc) {
  const root = doc.getRoot();
  const [skin] = root.listSkins();
  const [mesh] = root.listMeshes();
  if (root.listSkins().length !== 1 || root.listMeshes().length !== 1 || mesh.listPrimitives().length !== 1)
    throw Error('Expected a single guardian skin and mesh');
  const [part] = mesh.listPrimitives();
  const ids = part.getAttribute('JOINTS_0').getArray();
  const weights = part.getAttribute('WEIGHTS_0').getArray();
  const used = new Set(ids.filter((_, i) => weights[i] > 0));
  const bind = skin.getInverseBindMatrices();
  const matrices = bind.getArray();
  const remap = new Map();
  for (const [i, joint] of skin.listJoints().entries()) {
    if (!used.has(i)) skin.removeJoint(joint);
    else {
      matrices.copyWithin(remap.size * 16, i * 16, i * 16 + 16);
      remap.set(i, remap.size);
    }
  }
  bind.setArray(matrices.slice(0, remap.size * 16));
  for (let i = 0; i < ids.length; i++) ids[i] = remap.get(ids[i]) ?? 0;
}

export async function prepareNeutral(doc, key, resolution) {
  if (guardian(key)) compactPalette(doc);
  for (const t of doc.getRoot().listTextures()) {
    const size = resolution ?? (key === 'caldera' ? 2048 : doc.getRoot().listAnimations().length ? 1536 : 1024);
    const tex = await sharp(t.getImage()).resize(size, size, { withoutEnlargement: true }).png().toBuffer();
    t.setImage(tex).setMimeType('image/png');
  }
  const triangles = await reduceNeutral(doc, key, bakeNormals);
  return { triangles, quantizeNormal: guardian(key) ? 8 : 12 };
}
