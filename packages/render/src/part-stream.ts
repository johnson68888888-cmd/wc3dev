// A rigid assembly whose moving pieces share one surface. One indexed draw for the visible skin, another
// for its shadow. An indexed matrix per joint replaces a draw, material update and upload per moving part.
import { mergeAttributes } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  attribute,
  Fn,
  instanceIndex,
  mat3,
  normalLocal,
  positionGeometry,
  storage,
  tangentLocal,
  transformNormal,
  uint,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { SHADOW_LAYER } from './cells.ts';
import { uploadFirst } from './instance.ts';

type IndexOf = (geo: T.BufferGeometry) => T.BufferAttribute | undefined;
type Sleeve = T.Mesh<T.InstancedBufferGeometry>;

/** Mixed materials, custom vertex motion, cutouts and special view layers keep their individual draws. */
export function canPack(parts: readonly T.Mesh[]): boolean {
  if (parts.length < 3) return false;
  const mat = parts[0].material;
  if (
    !(mat instanceof T.MeshStandardNodeMaterial) ||
    mat.positionNode ||
    mat.vertexColors ||
    mat.transparent ||
    mat.alphaTest ||
    mat.displacementMap ||
    mat.maskNode ||
    mat.castShadowNode
  )
    return false;
  const skin = parts.filter((m) => m.layers.mask === 1);
  return (
    skin.length > 1 &&
    compatible(parts) &&
    skin.every((m) => m.receiveShadow === skin[0].receiveShadow) &&
    parts.every(
      (m) =>
        m.material === mat &&
        m.renderOrder === parts[0].renderOrder &&
        (m.layers.mask === 1 || (m.layers.mask === 1 << SHADOW_LAYER && m.castShadow)) &&
        !!m.geometry.index &&
        !(m instanceof T.SkinnedMesh) &&
        !m.geometry.morphAttributes.position,
    )
  );
}

function compatible(parts: readonly T.Mesh[]): boolean {
  const first = parts[0].geometry.attributes;
  for (const k of ['position', 'uv', 'normal', 'tangent']) {
    const ref = first[k];
    if (!ref) return false;
    for (const part of parts) {
      const a = part.geometry.attributes[k];
      if (
        !a ||
        ref.array.constructor !== a.array.constructor ||
        ref.itemSize !== a.itemSize ||
        ref.normalized !== a.normalized
      )
        return false;
    }
  }
  return true;
}

function indices(parts: T.Mesh[], coarse?: IndexOf): T.BufferAttribute {
  const read = (m: T.Mesh) => coarse?.(m.geometry) ?? (m.geometry.index as T.BufferAttribute);
  const count = parts.reduce((s, m) => s + read(m).count, 0);
  const points = parts.reduce((s, m) => s + m.geometry.attributes.position.count, 0);
  const out = points > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  let start = 0;
  let cursor = 0;
  for (const m of parts) {
    const a = read(m);
    for (let i = 0; i < a.count; i++) out[cursor++] = start + a.getX(i);
    start += m.geometry.attributes.position.count;
  }
  return new T.BufferAttribute(out, 1);
}

function motion(poses: T.StorageBufferAttribute, stride: number, cast: boolean): T.Node<'vec3'> {
  const matrices = storage(poses, 'mat4').toReadOnly();
  const joint = attribute<'float'>('aJoint', 'float');
  return Fn(() => {
    const mat = matrices.element(instanceIndex.mul(uint(stride)).add(uint(joint))).toVar();
    if (!cast) {
      normalLocal.assign(transformNormal(normalLocal, mat));
      tangentLocal.assign(mat3(mat).mul(tangentLocal));
    }
    // Hidden joints carry an identity rotation and a zero homogeneous flag. Collapse their triangles.
    const p = mat.mul(vec4(positionGeometry, 1)).toVar();
    return p.w.equal(0).select(vec3(0), p.xyz);
  })();
}

function sleeve(parts: T.Mesh[], all: T.Mesh[], poses: T.StorageBufferAttribute, cast: boolean): Sleeve {
  const base = parts[0];
  const mat = base.material as T.MeshStandardNodeMaterial;
  const ink = cast ? new T.MeshBasicNodeMaterial({ side: mat.side }) : mat.clone();
  ink.positionNode = motion(poses, all.length, cast);
  const geo = new T.InstancedBufferGeometry();
  for (const key of cast ? ['position'] : ['position', 'normal', 'tangent', 'uv']) {
    geo.setAttribute(key, mergeAttributes(parts.map((m) => m.geometry.attributes[key] as T.BufferAttribute)));
  }
  const id = new Float32Array(geo.attributes.position.count);
  let i = 0;
  for (const m of parts) {
    const end = i + m.geometry.attributes.position.count;
    id.fill(all.indexOf(m), i, end);
    i = end;
  }
  geo.setAttribute('aJoint', new T.BufferAttribute(id, 1));
  geo.setIndex(indices(parts));
  geo.instanceCount = 0;
  const mesh = new T.Mesh(geo, ink);
  mesh.name = base.name;
  mesh.castShadow = cast;
  mesh.receiveShadow = !cast && base.receiveShadow;
  mesh.renderOrder = base.renderOrder;
  if (cast) mesh.layers.set(SHADOW_LAYER);
  mesh.frustumCulled = mesh.visible = false;
  return mesh;
}

const hidden = new T.Matrix4();
hidden.elements[15] = 0;

export class PartStream {
  private readonly main: Sleeve;
  private readonly shade?: Sleeve;
  private readonly castFull?: T.BufferAttribute;
  private readonly castLow?: T.BufferAttribute;
  private readonly full: T.BufferAttribute | null;
  private readonly low?: T.BufferAttribute;
  private readonly poses: T.StorageBufferAttribute;
  private readonly lamp: T.InstancedBufferAttribute;

  constructor(root: T.Group, template: T.Mesh[], count: number, param: string, coarse?: IndexOf) {
    this.poses = new T.StorageBufferAttribute(count * template.length, 16);
    this.lamp = new T.InstancedBufferAttribute(new Float32Array(count), 1);
    const skin = template.filter((m) => m.layers.mask === 1);
    this.main = sleeve(skin, template, this.poses, false);
    this.main.geometry.setAttribute(param, this.lamp);
    this.full = this.main.geometry.index;
    if (coarse && skin.some((m) => coarse(m.geometry))) this.low = indices(skin, coarse);
    root.add(this.main);
    const shadow = template.filter((m) => m.castShadow);
    if (shadow.length) {
      this.shade = sleeve(shadow, template, this.poses, true);
      if (coarse && shadow.some((m) => coarse(m.geometry))) {
        this.castFull = this.shade.geometry.index ?? undefined;
        this.castLow = indices(shadow, coarse);
      }
      root.add(this.shade);
    }
  }

  put(row: number, parts: readonly T.Mesh[], signal: number, root: T.Object3D): void {
    this.lamp.setX(row, signal);
    const offset = row * parts.length;
    for (let i = 0; i < parts.length; i++) {
      const m = parts[i];
      let pose = m.matrixWorld;
      for (let o: T.Object3D | null = m; o && o !== root; o = o.parent)
        if (!o.visible) {
          pose = hidden;
          break;
        }
      pose.toArray(this.poses.array, (offset + i) * 16);
    }
  }

  end(n: number, far: boolean, stride: number): void {
    this.main.visible = n > 0;
    this.main.geometry.instanceCount = n;
    if (this.shade) {
      this.shade.visible = n > 0;
      this.shade.geometry.instanceCount = n;
      if (this.castLow && this.castFull) this.shade.geometry.setIndex(far ? this.castLow : this.castFull);
    }
    if (!n) return;
    this.main.geometry.setIndex(far && this.low ? this.low : this.full);
    uploadFirst(this.poses, n * stride * 16);
    uploadFirst(this.lamp, n);
  }
}
