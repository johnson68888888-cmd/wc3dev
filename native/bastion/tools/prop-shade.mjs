// Estimate how much of the sky each vertex can see. Orthographic depth maps from a Fibonacci sphere
// let stems shade their own leaves and worn timber shade the stones beneath it. No runtime depth pass.
const SIDE = 192;
const RAYS = 32;
const DEPTH = SIDE * SIDE;

function project(points, axis, scale, offset) {
  const out = new Float32Array(points.length / 3);
  for (let i = 0; i < out.length; i++) {
    const v = i * 3;
    out[i] = (axis[0] * points[v] + axis[1] * points[v + 1] + axis[2] * points[v + 2]) * scale + offset;
  }
  return out;
}

// Barycentric depth in texel units. Use both faces, since the leaves in some of the source meshes are thin.
function depthMap(x, y, z, faces) {
  const map = new Float32Array(DEPTH).fill(Number.NEGATIVE_INFINITY);
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i];
    const b = faces[i + 1];
    const c = faces[i + 2];
    const x0 = x[a];
    const y0 = y[a];
    const dx = x[b] - x0;
    const dy = y[b] - y0;
    const ex = x[c] - x0;
    const ey = y[c] - y0;
    const area = dx * ey - dy * ex;
    if (Math.abs(area) < 1e-6) continue;
    const left = Math.ceil(Math.min(x0, x[b], x[c]));
    const right = Math.max(x0, x[b], x[c]);
    const bottom = Math.max(y0, y[b], y[c]);
    for (let v = Math.ceil(Math.min(y0, y[b], y[c])); v <= bottom; v++) {
      for (let u = left; u <= right; u++) {
        const s = ((u - x0) * ey - (v - y0) * ex) / area;
        const t = ((v - y0) * dx - (u - x0) * dy) / area;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const at = v * SIDE + u;
        map[at] = Math.max(map[at], z[a] + s * (z[b] - z[a]) + t * (z[c] - z[a]));
      }
    }
  }
  return map;
}

function centered(g) {
  g.computeBoundingSphere();
  const { center, radius } = g.boundingSphere;
  const data = Float32Array.from(g.attributes.position.array);
  for (let i = 0; i < data.length; i += 3) {
    data[i] -= center.x;
    data[i + 1] -= center.y;
    data[i + 2] -= center.z;
  }
  return { data, scale: (SIDE / 2 - 2) / radius };
}

export function visibility(g, indices) {
  const { data, scale } = centered(g);
  const weights = new Float32Array(data.length / 3);
  const seen = new Float32Array(weights.length);
  for (let n = 0; n < RAYS; n++) {
    const angle = n * Math.PI * (3 - Math.sqrt(5));
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const h = 1 - (2 * n + 1) / RAYS;
    const r = Math.sqrt(1 - h * h);
    const normal = [c * r, h, s * r];
    const x = project(data, [s, 0, -c], scale, SIDE / 2);
    const y = project(data, [-c * h, r, -s * h], scale, SIDE / 2);
    const z = project(data, normal, scale, 0);
    const facing = project(g.attributes.normal.array, normal, 1, 0);
    const depth = depthMap(x, y, z, indices);
    for (let i = 0; i < weights.length; i++) {
      const w = facing[i];
      if (w <= 0) continue;
      weights[i] += w;
      const delta = depth[Math.round(y[i]) * SIDE + Math.round(x[i])] - z[i];
      // A half texel on a grazing face can span several texels along its normal.
      if (delta * w <= 0.92) seen[i] += w;
    }
  }
  return seen.map((light, i) => (weights[i] ? light / weights[i] : 1));
}
