// Instanced models: many copies of a few multi-material models, one InstancedMesh per (model, part), growing slots.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { showInstances, uploadItem } from './instance.ts';

/** Handle of one placed copy; stays valid until removed (other copies may move inside the buffers). */
export type ModelSlot = number & { readonly __modelSlot: unique symbol };
export interface ModelPart {
  readonly geo: THREE.BufferGeometry;
  readonly mat: THREE.Material;
}
export interface ModelInstancesOpts {
  /** Initial copies per model; buffers double when full. */
  capacity?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Cast each model's shadow with one merged proxy on this layer (enable it on the light's shadow camera) instead
   *  of its parts: one shadow-pass draw call per model kind. */
  shadowLayer?: number;
}

/** A part as drawn: visible parts on the default layer, the shadow proxy on `shadowLayer`. */
interface DrawPart extends ModelPart {
  readonly castShadow?: boolean;
  readonly layer?: number;
}
interface Batch {
  readonly parts: readonly DrawPart[];
  meshes: THREE.InstancedMesh[];
  /** Slot of each instance index. */
  owner: Int32Array;
  count: number;
  dirty: boolean;
}

const _m = new THREE.Matrix4();

const proxyMats = new Map<THREE.Side, THREE.Material>();
/** Plain material for shadow proxies: their geometry is position only, which the parts' materials may not accept. */
function proxyMat(side: THREE.Side): THREE.Material {
  let m = proxyMats.get(side);
  if (!m) {
    m = new THREE.MeshBasicNodeMaterial({ side });
    proxyMats.set(side, m);
  }
  return m;
}

function positionOnly(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.getAttribute('position'));
  const index = g.getIndex();
  if (index) out.setIndex(index);
  return out;
}

/**
 * One InstancedMesh per (model, part) in `group`, all created up front (so `warmUp` compiles them). Each frame:
 * `set` the moved copies, then `update()` (bounds of changed models, for culling).
 */
export class ModelInstances {
  readonly group = new THREE.Group();
  private readonly batches = new Map<string, Batch>();
  private readonly slotBatch: (Batch | null)[] = [];
  private readonly slotIndex: number[] = [];
  private readonly freeSlots: ModelSlot[] = [];
  // outgrown meshes live on (out of the scene) until their replacements have drawn: disposing them first would
  // release the shared pipeline and recompile it, a hitch mid-game
  private retired: THREE.InstancedMesh[] = [];
  private disposeNext: THREE.InstancedMesh[] = [];
  private readonly opts: Required<Omit<ModelInstancesOpts, 'shadowLayer'>> & ModelInstancesOpts;

  constructor(models: ReadonlyMap<string, readonly ModelPart[]>, opts: ModelInstancesOpts = {}) {
    this.opts = { capacity: 8, castShadow: true, receiveShadow: true, ...opts };
    for (const [key, parts] of models) {
      const b: Batch = { parts: this.drawParts(parts), meshes: [], owner: new Int32Array(0), count: 0, dirty: false };
      this.alloc(b, this.opts.capacity);
      this.batches.set(key, b);
    }
  }

  /** Copies of model `key` currently placed. */
  count(key: string): number {
    return this.batch(key).count;
  }

  /** Places a copy of model `key` (identity matrix until `set`). */
  add(key: string): ModelSlot {
    const b = this.batch(key);
    if (b.count === b.owner.length) this.alloc(b, Math.max(4, b.owner.length * 2));
    const slot = this.freeSlots.pop() ?? (this.slotBatch.length as ModelSlot);
    this.slotBatch[slot] = b;
    this.slotIndex[slot] = b.count;
    b.owner[b.count] = slot;
    for (const m of b.meshes) m.setMatrixAt(b.count, _m.identity());
    b.count++;
    this.sync(b);
    return slot;
  }

  /** Moves a copy: uploads that copy only; unchanged matrices cost a compare only. */
  set(slot: ModelSlot, matrix: THREE.Matrix4): void {
    const b = this.slotBatch[slot];
    if (!b) throw new Error(`ModelInstances: slot ${slot} is not placed`);
    const i = this.slotIndex[slot];
    const first = b.meshes[0];
    first.getMatrixAt(i, _m);
    if (_m.equals(matrix)) return;
    for (const m of b.meshes) {
      m.setMatrixAt(i, matrix);
      uploadItem(m.instanceMatrix, i);
    }
    b.dirty = true;
  }

  /** Removes a copy: the last copy of its model moves into its place. */
  remove(slot: ModelSlot): void {
    const b = this.slotBatch[slot];
    if (!b) return;
    const i = this.slotIndex[slot];
    const last = b.count - 1;
    const moved = b.owner[last];
    for (const m of b.meshes) m.instanceMatrix.array.copyWithin(i * 16, last * 16, last * 16 + 16);
    b.owner[i] = moved;
    this.slotIndex[moved] = i;
    b.count = last;
    this.slotBatch[slot] = null;
    this.freeSlots.push(slot);
    this.sync(b);
  }

  /** After this frame's `set` calls: refits the culling bounds of models that changed. Call once per frame. */
  update(): void {
    for (const m of this.disposeNext) m.dispose();
    this.disposeNext.length = 0;
    [this.disposeNext, this.retired] = [this.retired, this.disposeNext];
    for (const b of this.batches.values()) {
      if (!b.dirty) continue;
      b.dirty = false;
      for (const m of b.meshes) m.computeBoundingSphere();
    }
  }

  /** With `shadowLayer`: the parts without shadows plus one shadow-casting proxy merging them all. */
  private drawParts(parts: readonly ModelPart[]): DrawPart[] {
    const { shadowLayer: layer, castShadow } = this.opts;
    if (layer === undefined) return [...parts];
    const out: DrawPart[] = parts.map((p) => ({ ...p, castShadow: false }));
    if (!castShadow || parts.length === 0) return out;
    // position only: the depth pass of opaque, undeformed materials reads nothing else
    const geo = mergeGeometries(parts.map((p) => positionOnly(p.geo)));
    if (!geo) throw new Error('ModelInstances: shadow proxy could not be merged');
    out.push({ geo, mat: proxyMat(parts[0].mat.side), castShadow: true, layer });
    return out;
  }

  private batch(key: string): Batch {
    const b = this.batches.get(key);
    if (!b) throw new Error(`ModelInstances: no model '${key}'`);
    return b;
  }

  private sync(b: Batch): void {
    b.dirty = true;
    for (const m of b.meshes) showInstances(m, b.count);
  }

  /** (Re)creates the batch's meshes with room for `cap` copies, keeping the placed ones. */
  private alloc(b: Batch, cap: number): void {
    const owner = new Int32Array(cap);
    owner.set(b.owner.subarray(0, b.count));
    b.owner = owner;
    const old = b.meshes;
    b.meshes = b.parts.map((p, k) => {
      const m = new THREE.InstancedMesh(p.geo, p.mat, cap);
      m.castShadow = p.castShadow ?? this.opts.castShadow;
      m.receiveShadow = p.layer === undefined && this.opts.receiveShadow;
      if (p.layer !== undefined) m.layers.set(p.layer);
      const prev = old[k];
      if (prev) m.instanceMatrix.array.set(prev.instanceMatrix.array.subarray(0, b.count * 16));
      this.group.add(m);
      return m;
    });
    for (const m of old) {
      m.removeFromParent();
      this.retired.push(m);
    }
    this.sync(b);
  }
}
