// Copies of an articulated model, one draw per surface for compatible models. Detached clones can still
// aim a turret, read its muzzle, hide a round and animate a subassembly independently.
import { attribute } from 'three/tsl';
import * as T from 'three/webgpu';
import { showInstances, uploadFirst } from './instance.ts';
import { canPack, PartStream } from './part-stream.ts';

const PARAM = 'aPartSignal';
/** Per-copy value for the template's materials, for example the brightness of a lamp. */
export const partSignal = attribute<'float'>(PARAM, 'float');
const PAGE = 64;

interface Part {
  mesh: T.InstancedMesh;
  value: T.InstancedBufferAttribute;
  full: T.BufferAttribute | null;
  coarse?: T.BufferAttribute;
  used: number;
}

type Coarse = (geo: T.BufferGeometry) => T.BufferAttribute | undefined;
function instance(src: T.Mesh, coarse?: Coarse): Part {
  const geo = new T.BufferGeometry();
  const value = new T.InstancedBufferAttribute(new Float32Array(PAGE), 1);
  const full = src.geometry.index;
  for (const key of Object.keys(src.geometry.attributes)) geo.setAttribute(key, src.geometry.attributes[key]);
  geo.setAttribute(PARAM, value);
  geo.setIndex(full);
  const mesh = new T.InstancedMesh(geo, src.material, PAGE);
  mesh.layers.mask = src.layers.mask;
  mesh.renderOrder = src.renderOrder;
  mesh.castShadow = src.castShadow;
  mesh.receiveShadow = src.receiveShadow;
  mesh.name = src.name;
  mesh.frustumCulled = false;
  showInstances(mesh, 0);
  return { mesh, value, full, coarse: coarse?.(src.geometry), used: 0 };
}

function parts(root: T.Object3D): T.Mesh[] {
  const out: T.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.Mesh) out.push(o);
  });
  return out;
}

function visible(o: T.Object3D, root: T.Object3D): boolean {
  for (let cur: T.Object3D | null = o; cur && cur !== root; cur = cur.parent) if (!cur.visible) return false;
  return true;
}

export class PartBatch {
  /** Attach directly to the scene. Inputs are already culled and in world space. */
  readonly group = new T.Group();
  private readonly template: T.Mesh[];
  private readonly pages: (Part[] | PartStream)[] = [];
  private readonly packed: boolean;
  private readonly slots = new WeakMap<T.Object3D, T.Mesh[]>();
  private n = 0;

  private readonly coarse?: Coarse;

  constructor(root: T.Object3D, coarse?: Coarse) {
    this.coarse = coarse;
    this.template = parts(root);
    this.packed = canPack(this.template);
    this.page();
  }

  private page(): Part[] | PartStream {
    if (this.packed) {
      const page = new PartStream(this.group, this.template, PAGE, PARAM, this.coarse);
      this.pages.push(page);
      return page;
    }
    const page = this.template.map((m) => instance(m, this.coarse));
    for (const { mesh } of page) this.group.add(mesh);
    this.pages.push(page);
    return page;
  }

  private bind(root: T.Object3D): T.Mesh[] {
    const out = parts(root);
    if (out.length !== this.template.length || out.some((m, k) => m.geometry !== this.template[k].geometry))
      throw new Error('PartBatch expects clones of its rigid template');
    this.slots.set(root, out);
    return out;
  }

  /** Submit the finished pose of a detached clone of the template. */
  put(root: T.Object3D, signal: number): void {
    if (!root.visible) return;
    const input = this.slots.get(root) ?? this.bind(root);
    const page = this.pages[Math.floor(this.n / PAGE)] ?? this.page();
    const slot = this.n++ % PAGE;
    root.updateMatrixWorld();
    if (page instanceof PartStream) {
      page.put(slot, input, signal, root);
      return;
    }
    for (let k = 0; k < input.length; k++) {
      const m = input[k];
      if (!visible(m, root)) continue;
      const p = page[k];
      p.mesh.setMatrixAt(p.used, m.matrixWorld);
      p.value.setX(p.used++, signal);
    }
  }

  /** Publish and start a new frame. Empty pages, including ones used only last frame, draw nothing. */
  end(far = false): void {
    for (let i = 0; i < this.pages.length; i++) {
      const page = this.pages[i];
      if (page instanceof PartStream) {
        page.end(Math.max(0, Math.min(PAGE, this.n - i * PAGE)), far, this.template.length);
        continue;
      }
      publish(page, far);
    }
    this.n = 0;
  }
}

function publish(page: Part[], far: boolean): void {
  for (const p of page) {
    if (!p.used && !p.mesh.count) continue;
    if (p.coarse) p.mesh.geometry.setIndex(far ? p.coarse : p.full);
    showInstances(p.mesh, p.used);
    uploadFirst(p.value, p.used);
    p.used = 0;
  }
}
