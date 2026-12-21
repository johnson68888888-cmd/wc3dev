// Reproject the original tangent-space normal map through the dense surface onto the reduced triangles.
// Both meshes keep Tripo's UV atlas. Where the charts no longer overlap, retain the source (including its gutters).
import { sharp } from './deps.mjs';

function edge(positions, a, b, c, y1, y2) {
  return (positions[b] - positions[a]) * y2 - (positions[c] - positions[a]) * y1;
}

/** Visit texel centres inside both windings, interpolating the vertex normal in the rest pose.
 *  dP/du defines the tangent. The UV determinant preserves the handedness of mirrored islands. */
function raster(p, indices, width, height, visit) {
  const uv = p.getAttribute('TEXCOORD_0').getArray();
  const pos = p.getAttribute('POSITION').getArray();
  const normals = p.getAttribute('NORMAL').getArray();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    const u = uv[2 * a] * width - 0.5;
    const v = uv[2 * a + 1] * height - 0.5;
    const x1 = uv[2 * b] * width - 0.5 - u;
    const y1 = uv[2 * b + 1] * height - 0.5 - v;
    const x2 = uv[2 * c] * width - 0.5 - u;
    const y2 = uv[2 * c + 1] * height - 0.5 - v;
    // A few Tripo seam triangles span unrelated islands. Never paint those across the atlas.
    if (
      Math.max(Math.abs(x1), Math.abs(x2), Math.abs(x1 - x2)) > width * 0.045 ||
      Math.max(Math.abs(y1), Math.abs(y2), Math.abs(y1 - y2)) > height * 0.045
    )
      continue;
    const det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-8) continue;
    const sign = Math.sign(det);
    const tx = sign * edge(pos, 3 * a, 3 * b, 3 * c, y1, y2);
    const ty = sign * edge(pos, 3 * a + 1, 3 * b + 1, 3 * c + 1, y1, y2);
    const tz = sign * edge(pos, 3 * a + 2, 3 * b + 2, 3 * c + 2, y1, y2);
    const left = Math.max(0, Math.ceil(u + Math.min(0, x1, x2)));
    const right = Math.min(width - 1, Math.floor(u + Math.max(0, x1, x2)));
    const top = Math.max(0, Math.ceil(v + Math.min(0, y1, y2)));
    const bottom = Math.min(height - 1, Math.floor(v + Math.max(0, y1, y2)));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const k = ((x - u) * y2 - (y - v) * x2) / det;
        const l = ((y - v) * x1 - (x - u) * y1) / det;
        const j = 1 - k - l;
        if (Math.min(j, k, l) < 0) continue;
        const nx = normals[3 * a] * j + normals[3 * b] * k + normals[3 * c] * l;
        const ny = normals[3 * a + 1] * j + normals[3 * b + 1] * k + normals[3 * c + 1] * l;
        const nz = normals[3 * a + 2] * j + normals[3 * b + 2] * k + normals[3 * c + 2] * l;
        const px = pos[3 * a] * j + pos[3 * b] * k + pos[3 * c] * l;
        const py = pos[3 * a + 1] * j + pos[3 * b + 1] * k + pos[3 * c + 1] * l;
        const pz = pos[3 * a + 2] * j + pos[3 * b + 2] * k + pos[3 * c + 2] * l;
        frame(visit, (y * width + x) * 3, nx, ny, nz, tx, ty, tz, sign, px, py, pz);
      }
    }
  }
}

function frame(visit, i, x, y, z, ux, uy, uz, sign, px, py, pz) {
  const nn = Math.sqrt(x * x + y * y + z * z);
  if (nn < 1e-6) return;
  const nx = x / nn;
  const ny = y / nn;
  const nz = z / nn;
  const d = nx * ux + ny * uy + nz * uz;
  let tx = ux - nx * d;
  let ty = uy - ny * d;
  let tz = uz - nz * d;
  const tt = Math.sqrt(tx * tx + ty * ty + tz * tz);
  if (tt < 1e-10) return;
  tx /= tt;
  ty /= tt;
  tz /= tt;
  visit(
    i,
    nx,
    ny,
    nz,
    tx,
    ty,
    tz,
    sign * (ny * tz - nz * ty),
    sign * (nz * tx - nx * tz),
    sign * (nx * ty - ny * tx),
    px,
    py,
    pz,
  );
}

const byte = (x) => Math.round(127.5 * (Math.min(1, Math.max(-1, x)) + 1));

export async function bakeNormals(p, low) {
  const map = p.getMaterial().getNormalTexture();
  const {
    data: rgb,
    info: { width, height },
  } = await sharp(map.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (rgb.length !== width * height * 3) throw Error('Expected RGB normal map');
  const field = new Float32Array(rgb.length);
  const positions = new Float32Array(rgb.length);
  const pos = p.getAttribute('POSITION');
  const max = pos.getMax([]);
  const min = pos.getMin([]);
  const distance2 = (Math.max(...max.map((v, i) => v - min[i])) * 0.023) ** 2;
  raster(p, p.getIndices().getArray(), width, height, (i, nx, ny, nz, tx, ty, tz, bx, by, bz, px, py, pz) => {
    positions[i] = px;
    positions[i + 1] = py;
    positions[i + 2] = pz;
    const x = rgb[i] / 127.5 - 1;
    const y = rgb[i + 1] / 127.5 - 1;
    const z = rgb[i + 2] / 127.5 - 1;
    field[i] = tx * x + bx * y + nx * z;
    field[i + 1] = ty * x + by * y + ny * z;
    field[i + 2] = tz * x + bz * y + nz * z;
  });
  let written = 0;
  raster(p, low, width, height, (i, nx, ny, nz, tx, ty, tz, bx, by, bz, px, py, pz) => {
    if ((px - positions[i]) ** 2 + (py - positions[i + 1]) ** 2 + (pz - positions[i + 2]) ** 2 > distance2) return;
    const x = field[i];
    const y = field[i + 1];
    const z = field[i + 2];
    const h = nx * x + ny * y + nz * z;
    // Reject opposite surfaces at island folds. Keep existing padding and avoid unstable tangent flips.
    if (h < 0.28) return;
    const u = tx * x + ty * y + tz * z;
    const v = bx * x + by * y + bz * z;
    const len = Math.sqrt(u * u + v * v + h * h);
    rgb[i] = byte(u / len);
    rgb[i + 1] = byte(v / len);
    rgb[i + 2] = byte(h / len);
    written++;
  });
  if (written < width * height * 0.01) throw Error('Too few shared texels for normal projection');
  map
    .setImage(
      await sharp(rgb, { raw: { width, height, channels: 3 } })
        .png()
        .toBuffer(),
    )
    .setMimeType('image/png');
}
