// Instanced models: many copies of a few multi-material models, one InstancedMesh per (model, part), growing slots.
import * as THREE from 'three/webgpu';
import { whiteCopies } from './blank-maps.ts';
import { showInstances, uploadFirst, uploadItem } from './instance.ts';
import { coverCopy, fitCopies, modelSphere } from './model-bounds.ts';
import { type DrawPart, drawParts, type ModelPart, withAttributes } from './model-geo.ts';

export type { ModelPart } from './model-geo.ts';
/** Handle of one placed copy; stays valid until removed (other copies may move inside the buffers). */
export type ModelSlot = number & { readonly __modelSlot: unique symbol };
export interface ModelInstancesOpts {
  /** Initial copies per model; buffers double when full. */
  capacity?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Cast each model's shadow with one merged proxy on this layer (enable it on the light's shadow camera) instead
   *  of its parts: one shadow-pass draw call per model kind. */
  shadowLayer?: number;
  /** Per-instance float attributes (0 when added, `setFloat`), read by the materials as `attribute(name)`. */
  floats?: readonly string[];
  /** Gives every copy an instance colour, white: its materials then share their shaders with meshes that use one. */
  tint?: boolean;
}

interface Batch {
  readonly parts: readonly DrawPart[];
  meshes: THREE.InstancedMesh[];
  /** One attribute per `floats` name, shared by the batch's meshes. */
  floats: THREE.InstancedBufferAttribute[];
  /** Slot of each instance index. */
  owner: Int32Array;
  count: number;
  /** Model sphere in its own space. */
  readonly local: THREE.Sphere;
  /** Culling sphere of every mesh of the batch (one shared object): holds every copy, maybe loosely. */
  readonly sphere: THREE.Sphere;
  /** A copy grew `sphere` or was added / removed since the last refit. */
  loose: boolean;
  fitAt: number;
}

/** A loose batch sphere is refit over all copies at most once per this many `update` calls. */
export const REFIT_FRAMES = 30;
const _m = new THREE.Matrix4();

/**
 * One InstancedMesh per (model, part) in `group`, all created up front (so `warmUp` compiles them). Each frame:
 * `set` the moved copies, then `update()`. Culling spheres grow at once when a copy leaves them and are refit tight
 * (O(copies)) at most every REFIT_FRAMES updates.
 */
export class ModelInstances {
  readonly group = new THREE.Group();
  private readonly batches = new Map<string, Batch>();
  private readonly batchList: Batch[] = [];
  private readonly floatIndex: Map<string, number>;
  private frame = 0;
  private readonly slotBatch: (Batch | null)[] = [];
  private readonly slotIndex: number[] = [];
  private readonly freeSlots: ModelSlot[] = [];
  // outgrown meshes live on (out of the scene) until their replacements have drawn: disposing them first would
  // release the shared pipeline and recompile it, a hitch mid-game
  private retired: THREE.InstancedMesh[] = [];
  private disposeNext: THREE.InstancedMesh[] = [];
  private readonly opts: Required<Omit<ModelInstancesOpts, 'shadowLayer'>> & ModelInstancesOpts;

  constructor(models: ReadonlyMap<string, readonly ModelPart[]>, opts: ModelInstancesOpts = {}) {
    this.opts = { capacity: 8, castShadow: true, receiveShadow: true, floats: [], tint: false, ...opts };
    this.floatIndex = new Map(this.opts.floats.map((n, k) => [n, k]));
    for (const [key, parts] of models) {
      const drawn = drawParts(parts, this.opts.shadowLayer, this.opts.castShadow);
      const b: Batch = {
        parts: drawn,
        meshes: [],
        floats: [],
        owner: new Int32Array(0),
        count: 0,
        local: modelSphere(drawn),
        sphere: new THREE.Sphere(),
        loose: false,
        fitAt: Number.NEGATIVE_INFINITY,
      };
      this.alloc(b, this.opts.capacity);
      this.batches.set(key, b);
      this.batchList.push(b);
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
    for (const f of b.floats) f.array[b.count] = 0;
    coverCopy(b.sphere, b.local, b.meshes[0].instanceMatrix.array, b.count * 16);
    b.count++;
    this.sync(b);
    return slot;
  }

  /** Moves a copy: uploads that copy only; unchanged matrices cost a compare only. */
  set(slot: ModelSlot, matrix: THREE.Matrix4): void {
    const b = this.slotBatch[slot];
    if (!b) throw new Error(`ModelInstances: slot ${slot} is not placed`);
    const o = this.slotIndex[slot] * 16;
    const a = b.meshes[0].instanceMatrix.array;
    const e = matrix.elements;
    let k = 0;
    while (k < 16 && a[o + k] === Math.fround(e[k])) k++;
    if (k === 16) return;
    for (const m of b.meshes) {
      m.instanceMatrix.array.set(e, o);
      uploadItem(m.instanceMatrix, o / 16);
    }
    if (coverCopy(b.sphere, b.local, a, o)) b.loose = true;
  }

  /** Sets the per-instance float `name` (one of `floats`) of a copy; an unchanged value costs a compare only. */
  setFloat(slot: ModelSlot, name: string, v: number): void {
    const b = this.slotBatch[slot];
    if (!b) throw new Error(`ModelInstances: slot ${slot} is not placed`);
    const k = this.floatIndex.get(name);
    if (k === undefined) throw new Error(`ModelInstances: no float '${name}'`);
    const f = b.floats[k];
    const i = this.slotIndex[slot];
    if (f.array[i] === Math.fround(v)) return;
    f.array[i] = v;
    uploadItem(f, i);
  }

  /** Removes a copy: the last copy of its model moves into its place. */
  remove(slot: ModelSlot): void {
    const b = this.slotBatch[slot];
    if (!b) return;
    const i = this.slotIndex[slot];
    const last = b.count - 1;
    const moved = b.owner[last];
    for (const m of b.meshes) m.instanceMatrix.array.copyWithin(i * 16, last * 16, last * 16 + 16);
    for (const f of b.floats) f.array[i] = f.array[last];
    b.owner[i] = moved;
    this.slotIndex[moved] = i;
    b.count = last;
    this.slotBatch[slot] = null;
    this.freeSlots.push(slot);
    this.sync(b);
  }

  /** After this frame's `set` calls: refits loose culling spheres (throttled). Call once per frame. */
  update(): void {
    for (const m of this.disposeNext) m.dispose();
    this.disposeNext.length = 0;
    [this.disposeNext, this.retired] = [this.retired, this.disposeNext];
    const frame = ++this.frame;
    for (const b of this.batchList) {
      if (!b.loose || frame - b.fitAt < REFIT_FRAMES) continue;
      b.loose = false;
      b.fitAt = frame;
      fitCopies(b.sphere, b.local, b.meshes[0].instanceMatrix.array, b.count);
    }
  }

  private batch(key: string): Batch {
    const b = this.batches.get(key);
    if (!b) throw new Error(`ModelInstances: no model '${key}'`);
    return b;
  }

  private sync(b: Batch): void {
    b.loose = true;
    for (const m of b.meshes) showInstances(m, b.count);
    for (const f of b.floats) uploadFirst(f, b.count);
  }

  /** (Re)creates the batch's meshes with room for `cap` copies, keeping the placed ones. */
  private alloc(b: Batch, cap: number): void {
    const owner = new Int32Array(cap);
    owner.set(b.owner.subarray(0, b.count));
    b.owner = owner;
    const old = b.meshes;
    b.floats = this.opts.floats.map((_, k) => {
      const f = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
      const prev = b.floats[k];
      if (prev) f.array.set(prev.array.subarray(0, b.count));
      return f;
    });
    const extra = this.opts.floats.map((n, k) => [n, b.floats[k]] as const);
    b.meshes = b.parts.map((p, k) => {
      const m = new THREE.InstancedMesh(withAttributes(p.geo, extra), p.mat, cap);
      m.castShadow = p.castShadow ?? this.opts.castShadow;
      m.receiveShadow = p.layer === undefined && this.opts.receiveShadow;
      if (p.layer !== undefined) m.layers.set(p.layer);
      m.boundingSphere = b.sphere;
      if (this.opts.tint && p.layer === undefined) whiteCopies(m);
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
