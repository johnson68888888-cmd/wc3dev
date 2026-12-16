// Atlas the Tripo accessories and lock their geometry to the original wrist bind frames.
import { Vector3 } from 'three/webgpu';
import { atlas, read } from './atlas.mjs';
import { req } from './deps.mjs';
import { curl } from './mixamo-grip.mjs';
import { mq } from './mixamo-source.mjs';
import { ornaments, triangles } from './profiles.mjs';

const { MeshoptSimplifier } = req('meshoptimizer');
const palm = [0.023, -0.152, 0.046];
function closeFingers(rig, origin) {
  const spec = { radius: 0.044, start: 0.151, drift: 0.019, length: 0.123, palm };
  const p = rig.pr.getAttribute('POSITION');
  const n = rig.pr.getAttribute('NORMAL');
  for (let i = 0; i < p.getCount(); i++) {
    const name = rig.bones[rig.J[4 * i]].getName();
    if (name !== 'WristR' && !name.startsWith('RightHand')) continue;
    const v = new Vector3(...p.getElement(i, [])).sub(origin);
    const normal = new Vector3(...n.getElement(i, []));
    curl(v, normal, spec, 1);
    p.setElement(i, v.add(origin).toArray());
    n.setElement(i, normal.toArray());
  }
}
function append(acc, values) {
  const a = acc.getArray();
  const out = new a.constructor(a.length + values.length);
  out.set(a);
  out.set(values, a.length);
  acc.setArray(out);
}
function fit(v, normal, priest, mid, q, mirror) {
  if (priest) {
    const crown = v.y > 0.59;
    const width = crown ? 0.72 : 1;
    v.x *= width;
    v.z *= width;
    v.y = crown ? 0.59 + (v.y - 0.59) * width : v.y + Math.min(0, v.y - mid) * 0.19;
    if (v.y < mid) normal.y /= 1.19;
  }
  v.y -= mid;
  v.applyQuaternion(q);
  normal.applyQuaternion(q);
  if (mirror) {
    v.x *= -1;
    normal.x *= -1;
  }
}
function attach(rig, mesh, uv, side) {
  const { pr, bones, byName, inv } = rig;
  const priest = rig.id === '17B';
  const joint = bones.indexOf(byName.get(side === 1 ? 'LeftHand' : 'RightHand'));
  const origin = new Vector3().setFromMatrixPosition(inv[joint].clone().invert());
  if (priest) closeFingers(rig, origin);
  const at = origin.add(priest ? new Vector3(...palm) : new Vector3(side * 0.055, -0.126, 0.022));
  const q = priest ? mq(Math.PI / 2) : mq(3.03, -Math.PI / 2, -0.19);
  const scale = priest ? 2.02 : 0.48;
  const mid = priest ? 0.46 : 0.22;
  const extra = Object.fromEntries(pr.listSemantics().map((k) => [k, []]));
  const indices = [];
  const base = pr.getAttribute('POSITION').getCount();
  const unique = new Map();
  const mirror = !priest && side === 1;
  for (let i = 0; i < mesh.length; i++) {
    const [p, n, st] = mesh[mirror ? i + 2 - 2 * (i % 3) : i];
    const key = `${p.join()}:${st.join()}`;
    if (!unique.has(key)) {
      unique.set(key, base + unique.size);
      const v = new Vector3(...p);
      const normal = new Vector3(...n);
      fit(v, normal, priest, mid, q, mirror);
      extra.POSITION.push(...v.multiplyScalar(scale).add(at).toArray());
      extra.NORMAL.push(...normal.normalize().toArray());
      extra.TEXCOORD_0.push(...uv(st));
      extra._PART.push(6);
      extra._BLEND.push(6, 0);
      extra.JOINTS_0.push(joint, 0, 0, 0);
      extra.WEIGHTS_0.push(65535, 0, 0, 0);
    }
    indices.push(unique.get(key));
  }
  for (const [key, values] of Object.entries(extra)) append(pr.getAttribute(key), values);
  append(pr.getIndices(), indices);
}
export async function regalia(rig) {
  const { id, pr } = rig;
  const key = ornaments[id];
  if (id === '18C' || id === '19C') {
    const { rgb, mr } = await atlas(id, [id]);
    pr.getMaterial().getBaseColorTexture().setImage(rgb);
    pr.getMaterial().getMetallicRoughnessTexture().setImage(mr);
  }
  if (!key) return;
  const mesh = JSON.parse(read(key, 'mesh.json'));
  const sides = id === '16C' ? [-1, 1] : [-1];
  const target = 3 * triangles[id] - mesh.length * sides.length;
  await MeshoptSimplifier.ready;
  const ix = pr.getIndices();
  const [body, error] = MeshoptSimplifier.simplify(
    ix.getArray(),
    pr.getAttribute('POSITION').getArray(),
    3,
    target,
    0.015,
  );
  if (body.length > target) throw Error(`Body over budget ${id}`);
  ix.setArray(body);
  const { rgb, mr, coords } = await atlas(id, [id, key]);
  pr.getMaterial().getBaseColorTexture().setImage(rgb);
  pr.getMaterial().getMetallicRoughnessTexture().setImage(mr);
  const uv = pr.getAttribute('TEXCOORD_0');
  for (let i = 0; i < uv.getCount(); i++) {
    const [u, v] = uv.getElement(i, []);
    uv.setElement(i, coords[0]([u, 1 - v]));
  }
  for (const s of sides) attach(rig, mesh, coords[1], s);
  console.log(id, 'body error', error, 'total triangles', ix.getCount() / 3);
}
