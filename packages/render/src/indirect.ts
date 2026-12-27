// GPU-written instance streams for indexed meshes. Three still owns the render passes, attribute lifetime,
// vertex layouts and materials. One command table supplies instance counts to every indirect draw.
import * as THREE from 'three/webgpu';

import { BYTES, IndexedCommands, WORDS } from './indexed-commands.ts';

interface Stream {
  rows: THREE.InstancedInterleavedBuffer;
  gpu: GPUBuffer;
}
interface Draw extends Stream {
  source: THREE.BufferGeometry;
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry>;
  name: string;
}

/** Exact counts and compacted vertex attributes for a single, explicitly requested inspection. */
export interface DrawSample {
  name: string;
  stride: number;
  instances: number;
  indices: number;
  rows: Float32Array;
}

function mirror(source: THREE.Mesh, buf: THREE.InstancedInterleavedBuffer, names: readonly string[]) {
  const geo = new THREE.InstancedBufferGeometry();
  let offset = 0;
  for (const [key, a] of Object.entries(source.geometry.attributes)) {
    if (!names.includes(key)) geo.setAttribute(key, a);
  }
  for (const key of names) {
    const size = source.geometry.getAttribute(key).itemSize;
    geo.setAttribute(key, new THREE.InterleavedBufferAttribute(buf, size, offset));
    offset += size;
  }
  geo.setIndex(source.geometry.index);
  // A zero skips drawIndexedIndirect in three. Its count comes from the command, never from this sentinel.
  geo.instanceCount = 1;
  const mesh = new THREE.Mesh(geo, source.material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.castShadow = source.castShadow;
  mesh.receiveShadow = source.receiveShadow;
  mesh.layers.mask = source.layers.mask;
  mesh.renderOrder = source.renderOrder;
  if (!source.parent || !geo.index) throw Error('Indirect draws need an attached indexed mesh');
  source.parent.add(mesh);
  return mesh;
}

/** Shared by all compute jobs for a pass. Each job appends just the rows that survived culling. */
export class IndirectDraws extends IndexedCommands {
  private readonly draws: Draw[] = [];

  private stream(stride: number, capacity: number): Stream {
    const rows = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * stride), stride);
    this.backend.createStorageAttribute(rows);
    return { rows, gpu: this.backend.get(rows).buffer };
  }

  /** Register in the order the compute kernel uses. A second index (e.g. shadow) can share the first stream. */
  add(name: string, source: THREE.Mesh, names: readonly string[], capacity: number, share?: number): number {
    const i = this.draws.length;
    if ((i + 1) * WORDS > this.words.length) throw Error('Too many indirect draws');
    const stride = names.reduce((n, k) => n + source.geometry.getAttribute(k).itemSize, 0);
    const data = share === undefined ? this.stream(stride, capacity) : this.draws[share];
    if (data.rows.stride !== stride || data.rows.count < capacity) throw Error('Mismatched indirect vertex buffers');
    const mesh = mirror(source, data.rows, names);
    mesh.geometry.setIndirect(this.attr, i * BYTES);
    this.draws.push({ rows: data.rows, gpu: data.gpu, source: source.geometry, mesh, name });
    return i;
  }

  output(i: number): GPUBuffer {
    return this.draws[i].gpu;
  }

  show(i: number, active: boolean): void {
    const d = this.draws[i];
    d.mesh.visible = active;
    if (d.mesh.geometry.index !== d.source.index) d.mesh.geometry.setIndex(d.source.index);
    this.words[i * WORDS] = active ? (d.source.index?.count ?? 0) : 0;
  }

  hide(): void {
    for (const d of this.draws) d.mesh.visible = false;
  }

  /** Copy commands and their rows together. Diagnostic only. Nothing in the frame loop reads back instances. */
  async inspect(): Promise<DrawSample[]> {
    const cmd = this.device.createCommandEncoder();
    const offsets = new Map<GPUBuffer, number>();
    let size = this.commands.size;
    for (const { mesh, gpu } of this.draws) {
      if (!mesh.visible || offsets.has(gpu)) continue;
      offsets.set(gpu, size);
      size += gpu.size;
    }
    const copy = this.staging(size);
    cmd.copyBufferToBuffer(this.commands, 0, copy, 0, this.commands.size);
    for (const [gpu, offset] of offsets) cmd.copyBufferToBuffer(gpu, 0, copy, offset, gpu.size);
    this.device.queue.submit([cmd.finish()]);
    try {
      await copy.mapAsync(GPUMapMode.READ);
      const data = copy.getMappedRange();
      const words = new Uint32Array(data);
      return this.draws.map((d, i) => {
        const instances = words[i * WORDS + 1];
        const indices = words[i * WORDS];
        const stride = d.rows.stride;
        if (instances > d.rows.count || (instances && !indices)) throw Error('Invalid indirect draw');
        const rows = new Float32Array(data, offsets.get(d.gpu) ?? 0, instances * stride).slice();
        return { name: d.name, stride, instances, indices, rows };
      });
    } finally {
      copy.destroy();
    }
  }
}
