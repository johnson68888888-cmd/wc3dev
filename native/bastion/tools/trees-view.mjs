// CPU depth and cutout raster for the tree silhouette tests and the side-by-side contact sheets.
import * as T from 'three';

const sun = new T.Vector3(-0.5, 0.8, 0.4).normalize();
const { min, max, ceil, floor } = Math;
const cut = 0.4 * 255;

function scan(a, b, c, size, visit) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const ex = c.x - a.x;
  const ey = c.y - a.y;
  const area = dx * ey - ex * dy;
  if (!area) return;
  const x0 = max(0, ceil(min(a.x, b.x, c.x)));
  const x1 = min(size - 1, floor(max(a.x, b.x, c.x)));
  const y0 = max(0, ceil(min(a.y, b.y, c.y)));
  const y1 = min(size - 1, floor(max(a.y, b.y, c.y)));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const v = ((x - a.x) * ey - (y - a.y) * ex) / area;
      const w = ((y - a.y) * dx - (x - a.x) * dy) / area;
      if (v >= 0 && w >= 0 && v + w <= 1) visit(y * size + x, 1 - v - w, v, w);
    }
  }
}

function project(part, { size, turn, pitch, scale, distance }) {
  const { position, uv, normal } = part.geometry.attributes;
  const rotation = new T.Matrix4().makeRotationX(pitch).multiply(new T.Matrix4().makeRotationY(-turn));
  const p = new T.Vector3();
  const n = new T.Vector3();
  return Array.from({ length: position.count }, (_, i) => {
    p.fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld);
    n.fromBufferAttribute(normal, i).transformDirection(part.matrixWorld);
    const h = T.MathUtils.smoothstep(p.y, 0, 4.3);
    const light = (0.72 + 0.47 * max(0, n.dot(sun))) * (0.68 + 0.42 * h);
    p.y -= 2.85;
    p.applyMatrix4(rotation);
    const k = distance ? distance / (distance - p.z) : 1;
    const x = (size - 1) / 2 + p.x * k * scale;
    const y = (size - 1) / 2 - p.y * k * scale;
    return { x, y, k, z: p.z, u: uv.getX(i), v: uv.getY(i), light };
  });
}

export function render(part, paint, view) {
  const { size } = view;
  const verts = project(part, view);
  const width = Math.sqrt(paint.length / 4);
  const depth = new Float32Array(size * size).fill(Number.NEGATIVE_INFINITY);
  const data = Buffer.alloc(size * size * 4);
  const ix = part.geometry.index.array;
  const texel = (u) => min(width - 1, max(0, floor(u * width)));
  for (let i = 0; i < ix.length; i += 3) {
    const a = verts[ix[i]];
    const b = verts[ix[i + 1]];
    const c = verts[ix[i + 2]];
    scan(a, b, c, size, (at, u, v, w) => {
      const divisor = u * a.k + v * b.k + w * c.k;
      const r = (u * a.k) / divisor;
      const s = (v * b.k) / divisor;
      const t = (w * c.k) / divisor;
      const z = a.z * r + b.z * s + c.z * t;
      if (depth[at] >= z) return;
      const x = texel(a.u * r + b.u * s + c.u * t);
      const y = texel(a.v * r + b.v * s + c.v * t);
      const q = (y * width + x) * 4;
      if (paint[q + 3] < cut) return;
      depth[at] = z;
      const light = a.light * r + b.light * s + c.light * t;
      for (let k = 0; k < 3; k++) data[at * 4 + k] = min(255, paint[q + k] * light);
      data[at * 4 + 3] = 255;
    });
  }
  return data;
}
