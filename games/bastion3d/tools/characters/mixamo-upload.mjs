// Prepare unskinned upload copies in world units without touching the archived characters.
import fs from 'node:fs';
import path from 'node:path';
import { Matrix4 as M, Vector3 as V } from 'three/webgpu';
import { dir, file, io } from './mixamo-source.mjs';
import { actors } from './mixamo-takes.mjs';
import { figures } from './profiles.mjs';

const heroFiles = {
  19: 'plague-king',
  '04': 'ranger',
  '05': 'iron-guard',
  '06': 'blademaster',
  '07': 'frost-knight',
  '08': 'ghoul',
};
fs.writeFileSync(
  file('heights.json'),
  JSON.stringify(Object.fromEntries(actors.filter((id) => id !== '19C').map((id) => [id, figures[id][1]]))),
);
function exportObj(k, pts, idx) {
  const v = new Map();
  const arr = [];
  const faces = [];
  for (let i = 0; i < idx.length; i += 3) {
    const face = idx.slice(i, i + 3).map((j) => {
      const p = pts[j];
      if (!p) return 0;
      const key = p.map((x) => x.toFixed(5)).join(' ');
      if (!v.has(key)) {
        arr.push(`v ${key}`);
        v.set(key, arr.length);
      }
      return v.get(key);
    });
    if (!face.includes(0) && new Set(face).size === 3) faces.push(`f ${face.join(' ')}`);
  }
  fs.writeFileSync(file(`${k}.obj`), `${arr.join('\n')}\n${faces.join('\n')}\n`);
  console.log(k, v.size, faces.length);
}
for (const [k, f] of Object.entries(heroFiles)) {
  const r = (await io.read(path.join(dir, 'BeforeBank', `${f}.glb`))).getRoot();
  const s = r.listSkins()[0];
  const m = new M()
    .fromArray(s.listJoints()[0].getWorldMatrix())
    .multiply(new M().fromArray(s.getInverseBindMatrices().getElement(0, [])));
  const pr = r.listMeshes()[0].listPrimitives()[0];
  const p = pr.getAttribute('POSITION');
  const points = Array.from({ length: p.getCount() }, (_, i) =>
    new V(...p.getElement(i, [])).applyMatrix4(m).toArray(),
  );
  exportObj(k, points, Array.from(pr.getIndices().getArray()));
}
const raw = JSON.parse(fs.readFileSync(path.join(dir, '19C/mesh.json')));
const ps = raw.map(([p]) => {
  const [x, y, z] = p;
  if (
    Math.abs(x) > 0.265 ||
    (z < -0.015 && Math.abs(x) > 0.155 && y > 0.38) ||
    (y < 0.45 && (Math.abs(x) < 0.042 || Math.abs(x) > 0.19 || z < -0.012))
  )
    return null;
  return p.map((x) => x * 2.24);
});
exportObj(
  '19C-body',
  ps,
  ps.map((_, i) => i),
);
