// Where on each figure its power comes off: points of its own skin (hem, wing, shoulder spikes, crown) with the bone
// that carries them, picked from the baked model. node spots.mjs <rig folder>   -> src/data/arcane-spots.json
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const req = createRequire(join(process.env.GLTF_TOOLS ?? '.', 'package.json'));
const { NodeIO } = req('@gltf-transform/core');
const high = (p) => p[1];
const low = (p) => -p[1];
const back = (p) => p[1] * 0.6 - p[0];
const rim = (p) => p[1] * 0.7 + Math.abs(p[2]) - p[0] * 0.4;
/** Bones to look at, how a point is scored, how many to keep. */
const PICKS = {
  F1: {
    tip: [/^Head$/, (p) => p[1] - p[0] * 1.5, 1],
    hem: [/^(Tail|Fall|Side)[LR]3$/, low, 9],
    braid: [/^Braid[LR]3$/, low, 2],
  },
  S03A: {
    hem: [/^(Tail|Fall)[LR]3$/, low, 9],
    hair: [/^Lock[LR]3$|^Mane3$/, low, 6],
    crown: [/^Head$/, high, 4],
  },
  S07: {
    cape: [/^Cape[LR][23]$|^Train[23]$/, back, 14],
    hem: [/^Cape[LR]4$|^Train4$/, low, 10],
    crown: [/^Head$/, high, 5],
    side: [/^Cape[LR][123]$|^Drape[LR][23]$/, (p) => Math.abs(p[2]) + p[0] * 0.5, 14],
    shoulder: [/^Clav[LR]$|^Arm[LR]$/, high, 6],
  },
  E01S: {
    wing: [/^Wing[LR][12]$/, rim, 14],
    hem: [/^(Fall|Tail)[LR]3$|^Train3$/, low, 8],
  },
  E02R: {
    hem: [/^(Mantle|Gown)[LR]4$|^Cape4$|^Gown[LR]3$/, low, 9],
    collar: [/^Chest$/, rim, 8],
  },
  E03R: {
    shoulder: [/^Clav[LR]$/, high, 6],
    fist: [/^Fore[LR]$/, (p) => Math.abs(p[2]), 4],
  },
  E04R: {
    spike: [/^Clav[LR]$/, rim, 6],
    hem: [/^Skirt[LR]3$/, low, 4],
    crown: [/^Head$/, high, 3],
  },
  E05R: {
    collar: [/^Chest$/, rim, 6],
    hem: [/^(Tier|Front)[LR]3$|^Train3$/, low, 8],
  },
};
const apart = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);
/** `n` points well away from each other, the best first. */
function spread(all, n) {
  const own = [all[0]];
  while (own.length < n && own.length < all.length) {
    let [best, far] = [all[0], -1];
    for (const c of all) {
      const d = Math.min(...own.map((o) => apart(o, c)));
      if (d > far) [best, far] = [c, d];
    }
    own.push(best);
  }
  return own;
}
function pick(points, [bones, score, n]) {
  const all = points.filter((q) => bones.test(q.bone)).sort((a, b) => score(b.p) - score(a.p));
  if (!all.length) throw Error(`no skin on ${bones}`);
  // each side of the body gives its own best, or the higher shoulder takes them all
  const top = [1, -1].flatMap((s) => {
    const side = all.filter((q) => q.p[2] * s >= 0);
    return side.slice(0, Math.max(n, Math.ceil(side.length * 0.1)));
  });
  const thin = Math.ceil(top.length / 900);
  const some = n < 2 ? all : top.filter((_, k) => k % thin === 0);
  return spread(some, n).map((q) => [q.bone, ...q.p.map((v) => +v.toFixed(3))]);
}
const io = new NodeIO();
const out = {};
for (const [id, sets] of Object.entries(PICKS)) {
  const doc = await io.read(join(process.argv[2], `${id}.glb`));
  const node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getMesh() && n.getSkin());
  const names = node
    .getSkin()
    .listJoints()
    .map((j) => j.getName());
  const points = [];
  for (const prim of node.getMesh().listPrimitives()) {
    const [at, joints] = [prim.getAttribute('POSITION'), prim.getAttribute('JOINTS_0')];
    for (let k = 0; k < at.getCount(); k++)
      points.push({ p: at.getElement(k, []), bone: names[joints.getElement(k, [])[0]] });
  }
  out[id] = Object.fromEntries(Object.entries(sets).map(([name, how]) => [name, pick(points, how)]));
}
writeFileSync(new URL('../../src/data/arcane-spots.json', import.meta.url), `${JSON.stringify(out)}\n`);
