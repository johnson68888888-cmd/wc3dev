// Lays a fine body over its coarse twin and takes over the twin's weights from the nearest face.
import { Box3, Triangle, Vector3 } from 'three';

const boxOf = (position, seen) => {
  const box = new Box3();
  const p = new Vector3();
  for (const v of seen) box.expandByPoint(p.fromArray(position, v * 3));
  return box;
};

/** Scales and moves `body` onto the donor; returns the mean distance (m) that is left between them. */
export function fit(body, from) {
  const count = body.position.length / 3;
  const own = boxOf(body.position, Array(count).keys());
  const his = boxOf(from.position, new Set(from.faces.flat()));
  const scale = (his.max.y - his.min.y) / (own.max.y - own.min.y);
  const a = own.getCenter(new Vector3());
  const b = his.getCenter(new Vector3());
  const p = new Vector3();
  for (let i = 0; i < body.position.length; i += 3)
    p.fromArray(body.position, i).sub(a).multiplyScalar(scale).add(b).toArray(body.position, i);
}

export function borrow(body, from) {
  const at = (v) => new Vector3().fromArray(from.position, v * 3);
  const tris = from.faces.map((f) => {
    const t = new Triangle(...f.map(at));
    const mid = t.getMidpoint(new Vector3());
    return {
      f,
      t,
      mid,
      r: Math.max(mid.distanceTo(t.a), mid.distanceTo(t.b), mid.distanceTo(t.c)),
      n: t.getNormal(new Vector3()),
    };
  });
  const count = body.position.length / 3;
  body.joints = new Uint8Array(count * 4);
  body.weights = new Float32Array(count * 4);
  const [p, n, q, bary] = Array.from({ length: 4 }, () => new Vector3());
  let sum = 0;
  for (let v = 0; v < count; v++) {
    p.fromArray(body.position, v * 3);
    n.fromArray(body.normal, v * 3);
    let best = Number.POSITIVE_INFINITY;
    let hit;
    for (const s of tris) {
      if (s.mid.distanceTo(p) - s.r > best) continue;
      s.t.closestPointToPoint(p, q);
      // a sleeve lies close to the skirt: a face that looks the other way counts as further off
      const d = q.distanceTo(p) + 0.02 * (1 - n.dot(s.n));
      if (d >= best) continue;
      best = d;
      hit = [s, q.clone()];
    }
    const [s, spot] = hit;
    sum += spot.distanceTo(p);
    s.t.getBarycoord(spot, bary);
    const share = new Map();
    [bary?.x ?? 1, bary?.y ?? 0, bary?.z ?? 0].forEach((k, i) => {
      for (let j = s.f[i] * 4; j < s.f[i] * 4 + 4; j++)
        if (from.weights[j]) share.set(from.joints[j], (share.get(from.joints[j]) ?? 0) + from.weights[j] * k);
    });
    const four = [...share].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const all = four.reduce((k, [, w]) => k + w, 0);
    four.forEach(([j, w], k) => {
      body.joints[v * 4 + k] = j;
      body.weights[v * 4 + k] = w / all;
    });
  }
  return sum / count;
}
