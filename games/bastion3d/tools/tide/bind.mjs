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

/** The points in a sharp fold, where one layer of cloth meets another. */
function folds({ index }, { of, at }) {
  const edges = new Map();
  const found = new Set();
  const [u, v, n] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < index.length; i += 3) {
    const t = [of[index[i]], of[index[i + 1]], of[index[i + 2]]];
    n.crossVectors(u.subVectors(at[t[1]], at[t[0]]), v.subVectors(at[t[2]], at[t[0]])).normalize();
    for (let k = 0; k < 3; k++) {
      const [a, b] = [t[k], t[(k + 1) % 3]];
      const other = edges.get(`${b},${a}`);
      if (!other) {
        edges.set(`${a},${b}`, { n: n.clone(), far: t[(k + 2) % 3] });
        continue;
      }
      const rises = u.subVectors(at[other.far], at[a]).normalize().dot(n);
      if (rises > 0.2 && other.n.dot(n) < 0.55) found.add(a).add(b);
    }
  }
  return found;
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

/** Drops the triangles that hold together what `apart(bone, bone)` says only touches. */
function part(body, owner, of, apart) {
  const names = body.bones.map((b) => b.name);
  const name = (v) => names[owner[of[v]]];
  const kept = [];
  for (let i = 0; i < body.index.length; i += 3) {
    const [a, b, c] = body.index.subarray(i, i + 3);
    const [x, y, z] = [name(a), name(b), name(c)];
    if (!apart(x, y) && !apart(y, z) && !apart(z, x)) kept.push(a, b, c);
  }
  body.index = Uint32Array.from(kept);
}

/** Pieces of skin that hang together once what only touches is cut: [vertices, cut edges as [own, other]]. */
function pieces(near, alone) {
  const of = new Int32Array(near.length).fill(-1);
  const all = [];
  const visit = (piece, v, u) => {
    if (alone(v, u)) piece.cuts.push([v, u]);
    else if (of[u] < 0) {
      of[u] = all.length;
      piece.own.push(u);
    }
  };
  for (let s = 0; s < near.length; s++) {
    if (of[s] >= 0) continue;
    const piece = { own: [s], cuts: [] };
    of[s] = all.length;
    for (const v of piece.own) for (const u of near[v].keys()) visit(piece, v, u);
    all.push(piece);
  }
  return all;
}

/** Each point goes to the nearest of its heirs. */
function inherit(own, heirs, owner, at) {
  if (!heirs.length) return;
  for (const v of own) {
    const far = heirs.map((b) => away(at[v], b.a, b.b));
    owner[v] = heirs[far.indexOf(Math.min(...far))].i;
  }
}

/** A scrap cut off from its cloth goes to the limb it was cut from, else to its longest seam. */
function gather(names, owner, near, apart, bones, at) {
  const hair = new Set(bones.filter((b) => b.hair).map((b) => b.i));
  const alone = (v, u) => apart(names[owner[v]], names[owner[u]]);
  for (const { own, cuts } of pieces(near, alone)) {
    if (!cuts.length || own.length > near.length * 0.03) continue;
    const limb = cuts.filter(([v, u]) => !hair.has(owner[v]) && /^(Arm|Fore|Hand)/.test(names[owner[u]]));
    const seam = limb.length > cuts.length * 0.12 ? limb : cuts;
    const beside = new Set(seam.map(([, u]) => owner[u]));
    inherit(
      own,
      bones.filter((b) => beside.has(b.i)),
      owner,
      at,
    );
  }
}

/** The bone each point belongs to by itself, and how far outside it lies; `rule` may name one outright. */
function claims(at, bones, rule, named) {
  const cost = new Float64Array(at.length).fill(Number.POSITIVE_INFINITY);
  const owner = new Int32Array(at.length);
  const heap = new Heap();
  at.forEach((p, v) => {
    const own = rule?.(p);
    if (own) {
      owner[v] = named.get(own);
      if (named.get(own) === undefined) throw Error(`No bone ${own}`);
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
  return { cost, owner, heap };
}
/** Hands ownership on along the skin wherever that is the shorter way. */
function flood({ cost, owner, heap }, near, sharp, crease) {
  while (heap.list.length) {
    const [c, v] = heap.pop();
    if (c > cost[v]) continue;
    const over = sharp.has(v) ? crease : 0;
    for (const [u, way] of near[v]) {
      const d = way + over;
      if (c + d >= cost[u]) continue;
      cost[u] = c + d;
      owner[u] = owner[v];
      heap.push([c + d, u]);
    }
  }
}

/** `skin`: { bone: [thickness, tail?, hair?] } in metres; bones left out carry nothing. `rule(p)` may name the bone of
 * a point
 *  outright. `soft`: how often weights are averaged with their neighbours', or a function of the point (0..1) and
 *  that.
 *  `apart`: see `part`. `crease`: metres a sharp fold counts for on the way along the skin. */
export function bind(body, skin, { rule, soft = 5, mask, apart, crease = 0 } = {}) {
  const welded = weld(body);
  const { of, at, near } = welded;
  const sharp = crease ? folds(body, welded) : new Set();
  const bones = body.bones.flatMap((b, i) => {
    const s = skin[b.name];
    if (!s) return [];
    const child = body.bones.find((c) => c.parent === i);
    const tail = s[1] ?? child?.head ?? b.head;
    return [{ i, a: b.head, b: tail, r: s[0], hair: s[2] }];
  });
  const claimed = claims(at, bones, rule, body.at);
  flood(claimed, near, sharp, crease);
  const { owner } = claimed;
  if (apart) {
    const names = body.bones.map((b) => b.name);
    for (let i = 0; i < 2; i++) gather(names, owner, near, apart, bones, at);
    part(body, owner, of, apart);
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
