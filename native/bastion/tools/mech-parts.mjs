// The cut parts of a machine building as its file holds them: name, whose part it moves with and where its hinge sits,
// in metres of the field. The rules (sky.mjs) and the meshes (mechs.mjs) list them in this one order.
import { readFileSync as read } from 'node:fs';
import { FORGE_SIZE } from '../../../games/bastion3d/src/data/sky-units.ts';

export const ART = 'games/bastion3d/src/assets/sky/';
export function mechParts(id) {
  const file = read(`${ART}${id}.glb`);
  const { nodes } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
  const host = new Map(nodes.flatMap((n, i) => (n.children ?? []).map((c) => [c, i])));
  const list = [];
  const visit = (i, up) => {
    const { name, translation = [0, 0, 0], children = [], mesh, rotation, scale } = nodes[i];
    if (mesh !== undefined) return;
    if (rotation || scale) throw Error(`${id}: ${name} is turned or scaled`);
    const own = list.push({ name, up, at: translation.map((v) => +(v * FORGE_SIZE).toFixed(5)) }) - 1;
    for (const c of children) visit(c, own);
  };
  for (const i of nodes.keys()) if (!host.has(i)) visit(i, -1);
  return list;
}
