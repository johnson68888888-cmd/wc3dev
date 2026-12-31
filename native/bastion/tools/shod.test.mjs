// Whoever walks on two legs does it in boots of their own: the skin about a foot hangs on that leg, not on a gown.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as T from 'three';
import { dressedModel } from './bind.mjs';
import { rig } from './stroll-rig.mjs';

const src = 'games/bastion3d/src/assets/';
const FAMILIES = ['arcane', 'calamity', 'canyon', 'legion', 'models', 'sky', 'thornwood', 'tide'];
/** The share of the skin about a foot that has to follow its leg. A train may trail there too. */
const OWN = 0.6;
/** Fewer points than this about a foot are no foot. */
const FEW = 30;

/** Whether a model file holds a skin: the rest is props and houses. */
const skinned = (file) => {
  const bytes = readFileSync(file);
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12))).skins?.length > 0;
};
const place = (part, bone) => {
  const inverse = part.skeleton.boneInverses[part.skeleton.bones.indexOf(bone)].clone().invert();
  return new T.Vector3().setFromMatrixPosition(inverse).applyMatrix4(part.bindMatrixInverse);
};
/** How much of the skin close to the lower leg and the foot the joints from the shin down hold. */
function held(part, { shin, foot, toe }) {
  const { position, skinIndex, skinWeight } = part.geometry.attributes;
  const { bones } = part.skeleton;
  const [knee, ankle, tip] = [shin, foot, toe ?? foot].map((b) => place(part, b));
  const near = [new T.Line3(knee.clone().lerp(ankle, 0.5), ankle), new T.Line3(ankle, tip)];
  const reach = 0.22 * knee.distanceTo(ankle);
  const own = bones.map((b) => {
    for (let up = b; up; up = up.parent) if (up === shin) return true;
    return b === foot || b === toe;
  });
  const p = new T.Vector3();
  const spot = new T.Vector3();
  let [all, mine] = [0, 0];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    if (near.every((l) => l.closestPointToPoint(p, true, spot).distanceTo(p) > reach)) continue;
    all++;
    for (let k = 0; k < 4; k++) if (own[skinIndex.getComponent(i, k)]) mine += skinWeight.getComponent(i, k);
  }
  return all < FEW ? 1 : mine / all;
}

test('every boot hangs on its own leg', async () => {
  const stuck = [];
  let seen = 0;
  for (const family of FAMILIES)
    for (const file of readdirSync(src + family).filter((f) => f.endsWith('.glb') && skinned(`${src}${family}/${f}`))) {
      const url = `${family}/${file.slice(0, -4)}`;
      const part = (await dressedModel(url)).parts.find((p) => p.skeleton);
      const r = part && rig(part.skeleton.bones);
      if (!r) continue;
      seen++;
      for (const s of ['L', 'R']) {
        const share = held(part, r[s]);
        if (share < OWN) stuck.push(`${url} ${s} ${share.toFixed(2)}`);
      }
    }
  assert.ok(seen > 50, `only ${seen} bodies on two legs`);
  assert.deepEqual(stuck, []);
});
