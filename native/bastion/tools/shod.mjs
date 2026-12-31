// Some skins are one piece with the cloth about them, and a leg that touches the gown was bound to the gown: it stands
// still while the bone inside it walks. Cut such a leg out along the thinnest seam and bind it like the sound one.
import * as T from 'three';
import { longer } from './mend.mjs';

/** Whose leg hangs on the cloth, and which. */
const STUCK = { 'arcane/U06': 'L', 'arcane/E05R': 'L' };
/** In lengths of the calf from the bone: skin that faces outward within `skin` is leg up to
 * `thigh` over the knee; what lies beyond `cloth` or higher than `over` is not. */
const NEAR = { skin: 0.1, cloth: 0.24, over: 0.5, thigh: 0.42 };
const OTHER = { L: 'R', R: 'L' };
const ROW = [0, 1, 2, 3];

/** The points of a skin that are one in space, the way each faces, and its neighbours. */
function weave({ attributes: { position }, index }) {
  const first = new Map();
  const at = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(5)).join();
    if (!first.has(key)) first.set(key, i);
    return first.get(key);
  });
  const knots = new Map([...first.values()].map((i) => [i, { faces: new T.Vector3(), room: new Map() }]));
  const [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  for (let i = 0; i < index.count; i += 3) {
    const face = [0, 1, 2].map((k) => at[index.getX(i + k)]);
    for (const [k, p] of [a, b, c].entries()) p.fromBufferAttribute(position, face[k]);
    const normal = b.sub(a).cross(c.sub(a));
    for (const [k, p] of face.entries()) {
      knots.get(p).faces.add(normal);
      const q = face[(k + 1) % 3];
      if (p === q) continue;
      knots.get(p).room.set(q, 1);
      knots.get(q).room.set(p, 1);
    }
  }
  return { at, knots };
}
/** The way from one of `from` to one of `to` along edges with room left, or everything that can be reached. */
function trail(knots, from, to) {
  const came = new Map([...from].map((p) => [p, null]));
  for (const p of came.keys())
    for (const [q, room] of knots.get(p).room) {
      if (room <= 0 || came.has(q)) continue;
      came.set(q, p);
      if (to.has(q)) return { came, end: q };
    }
  return { came, end: null };
}
/** All that stays with `from` when the fewest edges are cut that part it from `to`. */
function parted(knots, from, to) {
  while (true) {
    const { came, end } = trail(knots, from, to);
    if (end === null) return new Set(came.keys());
    for (let q = end, p = came.get(q); p !== null; q = p, p = came.get(q)) {
      const [out, back] = [knots.get(p).room, knots.get(q).room];
      out.set(q, out.get(q) - 1);
      back.set(p, back.get(p) + 1);
    }
  }
}
/** The bones of a leg as they stand in the bind pose, and how far a point is from them. */
function limb({ skeleton, bindMatrixInverse }, side) {
  const joint = (name) => {
    const i = skeleton.bones.findIndex((b) => b.name === name + side);
    const inverse = skeleton.boneInverses[i].clone().invert();
    return new T.Vector3().setFromMatrixPosition(inverse).applyMatrix4(bindMatrixInverse);
  };
  const [thigh, calf, foot, toe] = ['Thigh', 'Calf', 'Foot', 'Toe'].map(joint);
  const bones = [new T.Line3(thigh, calf), new T.Line3(calf, foot), new T.Line3(foot, toe)];
  const from = (p) => {
    const spots = bones.map((l) => l.closestPointToPoint(p, true, new T.Vector3()));
    return spots.map((s) => p.clone().sub(s)).sort((a, b) => a.length() - b.length())[0];
  };
  return { knee: calf.y, long: calf.distanceTo(foot), from };
}
/** The points of the leg of that side. */
function cutOut(part, { knots }, side) {
  const { position } = part.geometry.attributes;
  const { knee, long, from } = limb(part, side);
  const skin = new Set();
  const cloth = new Set();
  for (const [i, { faces }] of knots) {
    const p = new T.Vector3().fromBufferAttribute(position, i);
    const off = from(p);
    if (off.length() > NEAR.cloth * long || p.y > knee + NEAR.over * long) cloth.add(i);
    else if (off.length() < NEAR.skin * long && off.dot(faces) > 0 && p.y < knee + NEAR.thigh * long) skin.add(i);
  }
  return parted(knots, skin, cloth);
}

/** The triangles that lie wholly on one side of the cut, and the edges of the cloth that lost theirs. */
function torn(list, at, leg) {
  const kept = [];
  const rims = [];
  for (let i = 0; i < list.length; i += 3) {
    const face = list.slice(i, i + 3);
    const held = face.map((v) => leg.has(at[v]));
    const count = held.filter(Boolean).length;
    if (count % 3 === 0) kept.push(...face);
    // The edge keeps its sense of turning.
    if (count === 1) rims.push([1, 2].map((k) => face[(held.indexOf(true) + k) % 3]));
  }
  return { kept, rims };
}
/** Edges that hang together, one list for every hole. */
function holes(rims, at) {
  const out = [];
  for (const rim of rims) {
    const ends = rim.map((v) => at[v]);
    const near = out.filter((h) => ends.some((v) => h.ends.has(v)));
    const hole = { rims: [rim, ...near.flatMap((h) => h.rims)], ends: new Set(ends) };
    for (const h of near) {
      for (const v of h.ends) hole.ends.add(v);
      out.splice(out.indexOf(h), 1);
    }
    out.push(hole);
  }
  return out;
}
/** Closes the cloth where the leg was: every hole gets a fan about its middle. */
function patch(g, at, rims) {
  const count = g.attributes.position.count;
  const list = Array.from(g.index.array);
  const added = [];
  const middles = [];
  for (const hole of holes(rims, at)) {
    const middle = new T.Vector3();
    for (const v of hole.ends) middle.add(new T.Vector3().fromBufferAttribute(g.attributes.position, v));
    middle.divideScalar(hole.ends.size);
    for (const [a, b] of hole.rims) {
      list.push(count + added.length, a, b);
      added.push(a);
      middles.push(middle);
    }
  }
  for (const [name, attr] of Object.entries(g.attributes)) g.setAttribute(name, longer(attr, name, added));
  for (const [i, p] of middles.entries()) g.attributes.position.setXYZ(count + i, p.x, p.y, p.z);
  g.setIndex(list);
}

/** Frees the leg of `url` that hangs on the cloth. */
export function shod(url, part) {
  const side = STUCK[url];
  if (!side) return;
  const g = part.geometry;
  const { position, skinIndex, skinWeight } = g.attributes;
  const names = part.skeleton.bones.map((b) => b.name);
  const other = new RegExp(`^(Thigh|Calf|Foot|Toe)${OTHER[side]}$`);
  const twin = names.map((n) => (other.test(n) ? names.indexOf(n.slice(0, -1) + side) : -1));
  const cloth = weave(g);
  const leg = cutOut(part, cloth, side);
  const sound = [...cloth.knots.keys()].filter((i) =>
    ROW.every((k) => !skinWeight.getComponent(i, k) || twin[skinIndex.getComponent(i, k)] >= 0),
  );
  // The bodies are built alike on both sides of the plane z = 0.
  const spots = sound.map((i) => new T.Vector3().fromBufferAttribute(position, i).multiply(new T.Vector3(1, 1, -1)));
  const p = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (!leg.has(cloth.at[i])) continue;
    p.fromBufferAttribute(position, i);
    let best = 0;
    for (const [k, s] of spots.entries()) if (s.distanceToSquared(p) < spots[best].distanceToSquared(p)) best = k;
    const like = ROW.map((k) => [skinIndex.getComponent(sound[best], k), skinWeight.getComponent(sound[best], k)]);
    skinIndex.setXYZW(i, ...like.map(([j, w]) => (w ? twin[j] : 0)));
    skinWeight.setXYZW(i, ...like.map(([, w]) => w));
  }
  const list = Array.from(g.index.array);
  const { kept, rims } = torn(list, cloth.at, leg);
  g.setIndex(kept);
  patch(g, cloth.at, rims);
  console.log(url, 'freed a leg of', leg.size, 'points and closed', rims.length, 'edges');
}
