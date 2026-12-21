// Fur tips cross many disconnected UV islands. Transfer all three tiles onto a fresh layout.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function duplicate(attr, mapping) {
  const data = attr.getArray();
  const stride = attr.getElementSize();
  const copy = new data.constructor(mapping.length * stride);
  for (const [i, v] of mapping.entries()) copy.set(data.subarray(v * stride, (v + 1) * stride), i * stride);
  attr.setArray(copy);
}

export function reproject(p, low) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fur-bake-'));
  const put = (file, data) => fs.writeFileSync(path.join(dir, file), data);
  const get = (file) => fs.readFileSync(path.join(dir, file));
  const array = (file, Type) => new Type(Uint8Array.from(get(file)).buffer);
  try {
    for (const name of ['POSITION', 'NORMAL', 'TEXCOORD_0']) put(name, p.getAttribute(name).getArray());
    put('high', Uint32Array.from(p.getIndices().getArray()));
    put('low', Uint32Array.from(low));
    const m = p.getMaterial();
    const maps = [m.getNormalTexture(), m.getBaseColorTexture(), m.getMetallicRoughnessTexture()];
    for (const [i, map] of maps.entries()) put(`${i}.png`, map.getImage());
    const script = fileURLToPath(new URL('./fur-atlas.py', import.meta.url));
    execFileSync(process.env.ATLAS_PYTHON ?? 'python', [script, dir], { stdio: 'inherit' });
    for (const [i, map] of maps.entries()) map.setImage(get(`${i}.png`));
    const mapping = array('mapping', Uint32Array);
    for (const attr of p.listAttributes()) duplicate(attr, mapping);
    p.getAttribute('NORMAL').setArray(array('coat', Float32Array));
    p.getAttribute('TEXCOORD_0').setArray(array('tex', Float32Array));
    p.getIndices().setArray(array('faces', Uint32Array));
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
}
