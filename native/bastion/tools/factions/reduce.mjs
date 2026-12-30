// Thin the Tripo originals of the factions along their texture seams, face them forward (+Z), stand them on the ground
// and give them their size in metres.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4, Vector3 } from 'three';
import { open, plain, reduce } from '../companions/thin.mjs';
import { ALL } from './bodies.mjs';
import { original, WORK } from './originals.mjs';
import { twin } from './twin.mjs';

/** The exports look along +X. */
function face(p, turn, high) {
  const v = new Vector3();
  const spin = new Matrix4().makeRotationY(-Math.PI / 2 + turn);
  for (const name of ['POSITION', 'NORMAL']) {
    const a = p.getAttribute(name).getArray();
    for (let i = 0; i < a.length; i += 3) v.fromArray(a, i).applyMatrix4(spin).toArray(a, i);
  }
  const at = p.getAttribute('POSITION');
  const [lo, hi] = [at.getMin([]), at.getMax([])];
  const k = high / (hi[1] - lo[1]);
  const off = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  const a = at.getArray();
  for (let i = 0; i < a.length; i++) a[i] = (a[i] - off[i % 3]) * k;
}

mkdirSync(WORK, { recursive: true });
for (const id of process.argv.slice(2)) {
  const { turn, high, budget, twin: deep } = ALL[id];
  const { doc, p } = await open(original(id));
  const record = reduce(p, budget);
  p.setAttribute('TANGENT', null);
  face(p, turn, high);
  if (deep) twin(p, deep);
  for (const node of doc.getRoot().listNodes()) node.setMatrix(new Matrix4().toArray());
  writeFileSync(join(WORK, `${id}.json`), JSON.stringify(record));
  await plain.write(join(WORK, `${id}.glb`), doc);
  const at = p.getAttribute('POSITION');
  console.log(
    id,
    record.reduced,
    record.error.toFixed(4),
    [...at.getMin([]), ...at.getMax([])].map((x) => x.toFixed(2)).join(' '),
  );
}
