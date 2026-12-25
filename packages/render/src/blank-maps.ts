// Blank maps and tints for model parts that came without: they draw with the shader of the full ones beside them.
import {
  BufferAttribute,
  type BufferGeometry,
  type ColorSpace,
  DataTexture,
  DoubleSide,
  FrontSide,
  InstancedBufferAttribute,
  type InstancedMesh,
  LinearFilter,
  type Mesh,
  type MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three/webgpu';
import { floatAttribute } from './float-attribute.ts';

function sheet(data: Uint8Array<ArrayBuffer>, width: number, colorSpace: ColorSpace | ''): DataTexture {
  const t = new DataTexture(data, width, data.length / width / 4);
  t.colorSpace = colorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter; // as the real ones: nearest is read by other code
  t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** Changes nothing where a colour or a light map belongs. */
export const WHITE = sheet(new Uint8Array(4).fill(255), 1, SRGBColorSpace);
const EVEN = sheet(new Uint8Array(4).fill(255), 1, NoColorSpace);
const FLAT = sheet(new Uint8Array([128, 128, 255, 255]), 1, NoColorSpace);

const encode = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** The colours of the corners as a texture: two by two texels a triangle, so that it blends them just as before. */
function paint(geo: BufferGeometry): DataTexture {
  const ink = floatAttribute(geo.getAttribute('color'));
  const triangles = ink.count / 3;
  const across = Math.ceil(Math.sqrt(triangles));
  const [width, height] = [across * 2, Math.ceil(triangles / across) * 2];
  const data = new Uint8Array(width * height * 4).fill(255);
  const uv = new Float32Array(ink.count * 2);
  for (let t = 0; t < triangles; t++) {
    const [x, y] = [(t % across) * 2, Math.floor(t / across) * 2];
    for (let k = 0; k < 4; k++) {
      const [u, v] = [x + (k & 1), y + (k >> 1)];
      if (k < 3) uv.set([(u + 0.5) / width, (v + 0.5) / height], (t * 3 + k) * 2);
      for (let c = 0; c < 3; c++) {
        const at = (corner: number): number => ink.getComponent(t * 3 + corner, c);
        const value = k < 3 ? at(k) : at(1) + at(2) - at(0);
        data[(v * width + u) * 4 + c] = Math.round(encode(Math.min(1, Math.max(0, value))) * 255);
      }
    }
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
  geo.deleteAttribute('color');
  return sheet(data, width, SRGBColorSpace);
}

/** Both sides of a surface as triangles of their own. */
function backed(geo: BufferGeometry): BufferGeometry {
  const whole = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const [name, a] of Object.entries(whole.attributes)) {
    const [n, size] = [a.count, a.itemSize];
    const data = new (a.array.constructor as Float32ArrayConstructor)(n * 2 * size);
    const both = new BufferAttribute(data, size, a.normalized);
    for (let i = 0; i < n * 2; i++) {
      const from = i < n ? i : i - (i % 3) + 2 - (i % 3) - n; // the back runs the other way round
      for (let c = 0; c < size; c++)
        both.setComponent(i, c, a.getComponent(from, c) * (name === 'normal' && i >= n ? -1 : 1));
    }
    whole.setAttribute(name, both);
  }
  return whole;
}

/** Gives a part blank textures for those it lacks; colours at its corners and a second side go into its geometry. */
export function blankMaps(part: Mesh<BufferGeometry, MeshStandardMaterial>): void {
  const { material } = part;
  material.normalMap ??= FLAT;
  material.roughnessMap ??= EVEN;
  material.metalnessMap ??= EVEN;
  material.emissiveMap ??= WHITE;
  if (material.map) return;
  if (material.side === DoubleSide) {
    part.geometry = backed(part.geometry);
    material.side = FrontSide;
  }
  if (material.vertexColors) {
    if (part.geometry.index) part.geometry = part.geometry.toNonIndexed();
    material.map = paint(part.geometry);
    material.vertexColors = false;
  } else {
    material.map = WHITE;
    const { count } = part.geometry.getAttribute('position');
    if (!part.geometry.hasAttribute('uv'))
      part.geometry.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
  }
}

/** White colours for the copies of `mesh`: it draws with the shader of the batches that tint theirs. */
export function whiteCopies<M extends InstancedMesh>(mesh: M): M {
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3).fill(1), 3);
  return mesh;
}
