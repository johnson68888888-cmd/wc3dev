// Ties a delivered body, which comes without a skeleton, to the bones measured on it. A bone owns the skin it reaches
// along the surface first, so a sleeve beside a hip or a strap over a leg follows its own bone, not the nearest one.
import { Vector3 } from 'three';
import { relax } from '../duty/rig.mjs';

/** How much farther a point outside a bone's own thickness counts than the way along the skin. */
const OUTSIDE = 3;

function weld({ position, index }) {
  const ids = new Map();
  const of = new Int32Array(position.length / 3);
  const at = [];
  for (let v = 0; v < of.length; v++) {
    const p = position.slice(v * 3, v * 3 + 3);
    const key = [...p].map((x) => Math.round(x * 5000)).join();
    if (!ids.has(key)) {
      ids.set(key, at.length);
      at.push(new Vector3(...p));
    }
    of[v] = ids.get(key);
  }
  const near = at.map(() => new Map());
  for (let i = 0; i < index.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [of[index[i + k]], of[index[i + ((k + 1) % 3)]]];
      if (a === b) continue;
      const d = at[a].distanceTo(at[b]);
      near[a].set(b, d);
      near[b].set(a, d);
    }
  return { of, at, near };
}

const ab = new Vector3();
const ap = new Vector3();
function away(p, a, b) {
  ab.subVectors(b, a);
  ap.subVectors(p, a);
  const u = Math.min(1, Math.max(0, ap.dot(ab) / Math.max(1e-9, ab.lengthSq())));
  return ap.addScaledVector(ab, -u).length();
}

/** A binary heap of [cost, vertex]. */
class Heap {
  list = [];
  push(item) {
    const { list } = this;
    let i = list.push(item) - 1;
    for (let up = (i - 1) >> 1; i > 0 && list[up][0] > item[0]; up = (i - 1) >> 1) {
      list[i] = list[up];
      i = up;
    }
    list[i] = item;
  }
  pop() {
    const { list } = this;
    const top = list[0];
    const last = list.pop();
    if (!list.length) return top;
    let i = 0;
    while (true) {
      let k = i * 2 + 1;
      if (k >= list.length) break;
      if (k + 1 < list.length && list[k + 1][0] < list[k][0]) k++;
      if (list[k][0] >= last[0]) break;
      list[i] = list[k];
      i = k;
    }
    list[i] = last;
    return top;
  }
}

/** `skin`: { bone: [thickness, tail?] } in metres; bones left out carry nothing. `rule(p)` may name the bone of a point
 *  outright. `soft`: how often weights are averaged with their neighbours', or a function of the point (0..1) and
 *  that. */
export function bind(body, skin, { rule, soft = 5, mask } = {}) {
  const { of, at, near } = weld(body);
  const bones = body.bones.flatMap((b, i) => {
    const s = skin[b.name];
    if (!s) return [];
    const child = body.bones.find((c) => c.parent === i);
    const tail = s[1] ?? child?.head ?? b.head;
    return [{ i, a: b.head, b: tail, r: s[0] }];
  });
  const cost = new Float64Array(at.length).fill(Number.POSITIVE_INFINITY);
  const owner = new Int32Array(at.length);
  const heap = new Heap();
  at.forEach((p, v) => {
    const named = rule?.(p);
    if (named) {
      owner[v] = body.at.get(named);
      if (owner[v] === undefined) throw Error(`No bone ${named}`);
      cost[v] = -1;
      return;
    }
    for (const b of bones) {
      const c = Math.max(0, away(p, b.a, b.b) - b.r) * OUTSIDE + (away(p, b.a, b.b) / b.r) * 1e-3;
      if (c < cost[v]) {
        cost[v] = c;
        owner[v] = b.i;
      }
    }
    heap.push([cost[v], v]);
  });
  while (heap.list.length) {
    const [c, v] = heap.pop();
    if (c > cost[v]) continue;
    for (const [u, d] of near[v])
      if (c + d < cost[u]) {
        cost[u] = c + d;
        owner[u] = owner[v];
        heap.push([c + d, u]);
      }
  }
  const count = of.length;
  body.joints = new Uint16Array(count * 4);
  body.weights = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    body.joints[v * 4] = owner[of[v]];
    body.weights[v * 4] = 1;
  }
  const p = new Vector3();
  relax(body, mask ? (v) => mask(p.fromArray(body.position, v * 3)) : () => 1, soft);
  return body;
}

/** Gives a body its bones: [name, parent, [x, y, z]] in metres. */
export function skeleton(body, bones) {
  body.at = new Map(bones.map(([name], i) => [name, i]));
  body.bones = bones.map(([name, parent, head]) => {
    if (parent && !body.at.has(parent)) throw Error(`${name} hangs from a missing ${parent}`);
    return { name, parent: parent ? body.at.get(parent) : -1, head: new Vector3(...head) };
  });
  return body;
}
