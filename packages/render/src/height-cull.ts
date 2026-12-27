// One terrain draw, no per-tile draw calls, no CPU readback. Only the index buffer changes with the camera.
import * as THREE from 'three/webgpu';
import { computeDevice, IndexedCommands } from './indexed-commands.ts';
import { BLOCK, type TerrainKernel, terrainKernel, tileBounds } from './tile-visibility.ts';

interface Field {
  geo: THREE.BufferGeometry;
  bounds: GPUBuffer;
  index: GPUBuffer;
  bind: GPUBindGroup;
  groups: number;
  side: number;
}

/** A single world-space square XZ height field, ordered as gridIndex(n-1,n-1,n), with no other viewing camera. */
export class HeightCull extends IndexedCommands {
  private readonly params = new Float32Array(28);
  private readonly view: GPUBuffer;
  private field?: Field;
  private active = false;
  private readonly kernel: TerrainKernel;
  private constructor(renderer: THREE.WebGPURenderer, kernel: TerrainKernel) {
    super(renderer, 1);
    this.kernel = kernel;
    this.words[1] = 1;
    this.view = this.device.createBuffer({
      size: this.params.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  }
  static async prepare(renderer: THREE.WebGPURenderer): Promise<HeightCull | undefined> {
    const device = computeDevice(renderer);
    if (!device) return;
    return new HeightCull(renderer, await terrainKernel(renderer, device));
  }
  /** Attach once before first use. Three owns and disposes the geometry and index. */
  attach(geo: THREE.BufferGeometry): void {
    const pos = geo.getAttribute('position');
    const side = Math.sqrt(pos.count);
    if (!Number.isInteger(side) || !geo.index || geo.index.count !== (side - 1) ** 2 * 6)
      throw Error('Expected a square terrain grid');
    this.field?.bounds.destroy();
    const src = geo.index.array;
    const attr = new THREE.StorageBufferAttribute(src instanceof Uint32Array ? src : new Uint32Array(src), 1);
    geo.setIndex(attr);
    this.backend.createIndexAttribute(attr);
    const index = this.backend.get(attr).buffer;
    const boxes = tileBounds(pos.array, side);
    const bounds = this.device.createBuffer({
      size: boxes.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(bounds, 0, boxes);
    const bind = this.kernel.bind({
      view: { buffer: this.view },
      boxes: { buffer: bounds },
      draw: { buffer: this.commands },
      indices: { buffer: index },
    });
    const groups = Math.ceil((side - 1) / BLOCK);
    this.field = { geo, bounds, index, bind, groups, side };
    this.params[24] = side;
    this.params[25] = groups;
    this.active = false;
  }
  private changed(view: THREE.Frustum): boolean {
    let dirty = !this.active;
    const v = this.params;
    for (let i = 0; i < 6; i++) {
      const p = view.planes[i];
      const { x, y, z } = p.normal;
      const o = i * 4;
      if (
        v[o] !== Math.fround(x) ||
        v[o + 1] !== Math.fround(y) ||
        v[o + 2] !== Math.fround(z) ||
        v[o + 3] !== Math.fround(p.constant)
      )
        dirty = true;
      v[o] = x;
      v[o + 1] = y;
      v[o + 2] = z;
      v[o + 3] = p.constant;
    }
    return dirty;
  }
  update(view: THREE.Frustum, enable = true): void {
    const f = this.field;
    if (!f) return;
    if (!enable) {
      if (this.active && f.geo.index) {
        f.geo.setIndirect(null);
        this.device.queue.writeBuffer(f.index, 0, f.geo.index.array as Uint32Array<ArrayBuffer>);
      }
      this.active = false;
      return;
    }
    if (!this.changed(view)) return;
    if (!this.active) f.geo.setIndirect(this.attr);
    this.active = true;
    this.begin();
    this.device.queue.writeBuffer(this.view, 0, this.params);
    const cmd = this.device.createCommandEncoder();
    const pass = cmd.beginComputePass();
    pass.setPipeline(this.kernel.pipeline);
    pass.setBindGroup(0, f.bind);
    pass.dispatchWorkgroups(f.groups, f.groups);
    pass.end();
    this.device.queue.submit([cmd.finish()]);
  }
  record(renderer: THREE.WebGPURenderer): void {
    if (!this.active) return;
    this.account(renderer.info.render);
    this.count();
  }
  /** Explicit diagnostics only. Copy the exact command and its indices before the next camera update. */
  async inspect() {
    const f = this.field;
    if (!this.active || !f) return;
    const params = this.params.slice();
    const { size } = this.commands;
    const copy = this.staging(size + f.index.size);
    const cmd = this.device.createCommandEncoder();
    cmd.copyBufferToBuffer(this.commands, 0, copy, 0, size);
    cmd.copyBufferToBuffer(f.index, 0, copy, size, f.index.size);
    this.device.queue.submit([cmd.finish()]);
    try {
      await copy.mapAsync(GPUMapMode.READ);
      const bytes = copy.getMappedRange();
      const n = new Uint32Array(bytes)[0];
      return {
        side: f.side,
        block: BLOCK,
        params,
        xyz: f.geo.getAttribute('position').array,
        indices: new Uint32Array(bytes, size, n).slice(),
      };
    } finally {
      copy.destroy();
    }
  }
}
