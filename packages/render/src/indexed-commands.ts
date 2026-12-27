// One argument table per group of GPU-driven draw calls. These buffers live as long as the renderer.
import * as THREE from 'three/webgpu';

// The same device and attributes as WebGPUBackend, including the VERTEX and INDIRECT usages when bound as storage.
interface Backend {
  device: GPUDevice;
  get(key: object): { buffer: GPUBuffer };
  createStorageAttribute(a: THREE.InstancedInterleavedBuffer): void;
  createIndexAttribute(a: THREE.StorageBufferAttribute): void;
  createIndirectStorageAttribute(a: THREE.IndirectStorageBufferAttribute): void;
}

export const WORDS = 5; // indexCount, instanceCount, firstIndex, baseVertex, firstInstance
export const BYTES = WORDS * Uint32Array.BYTES_PER_ELEMENT;

/** The test-only WebGL renderer has neither device queues nor indirect draws. */
export function computeDevice(renderer: THREE.WebGPURenderer): GPUDevice | undefined {
  if (typeof GPUBufferUsage === 'undefined') return;
  const device = (renderer.backend as unknown as Partial<Backend>)?.device;
  return typeof device?.createComputePipelineAsync === 'function' ? device : undefined;
}

export class IndexedCommands {
  protected readonly backend: Backend;
  protected readonly attr: THREE.IndirectStorageBufferAttribute;
  protected readonly words: Uint32Array<ArrayBuffer>;
  protected readonly device: GPUDevice;
  readonly commands: GPUBuffer;
  constructor(renderer: THREE.WebGPURenderer, capacity: number) {
    const backend = renderer.backend as unknown as Backend;
    this.device = backend.device;
    this.backend = backend;
    this.words = new Uint32Array(capacity * WORDS);
    this.attr = new THREE.IndirectStorageBufferAttribute(this.words, WORDS);
    backend.createIndirectStorageAttribute(this.attr);
    this.commands = backend.get(this.attr).buffer;
  }

  /** Reset counts before dispatch, without ever waiting for the previous frame. */
  begin(): void {
    this.device.queue.writeBuffer(this.commands, 0, this.words);
  }

  protected staging(size: number): GPUBuffer {
    return this.device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  }

  /** three 0.188's render.info omits indirect draws. Only the performance HUD requests this tiny asynchronous copy. */
  private counter?: GPUBuffer;
  private sampling = false;
  private frames = 0;
  private readonly totals = { drawCalls: 0, triangles: 0 };
  count(): void {
    if (++this.frames % 6 === 1 && !this.sampling)
      void this.readCount().catch(() => {
        this.counter = undefined;
      });
  }
  private async readCount(): Promise<void> {
    this.sampling = true;
    this.counter ??= this.staging(this.commands.size);
    const copy = this.counter;
    const cmd = this.device.createCommandEncoder();
    cmd.copyBufferToBuffer(this.commands, 0, copy, 0, copy.size);
    this.device.queue.submit([cmd.finish()]);
    try {
      await copy.mapAsync(GPUMapMode.READ);
      const words = new Uint32Array(copy.getMappedRange());
      const sum = this.totals;
      sum.triangles = sum.drawCalls = 0;
      for (let i = 0; i < words.length; i += WORDS) {
        if (words[i]) sum.drawCalls++;
        sum.triangles += (words[i] / 3) * words[i + 1];
      }
    } finally {
      copy.unmap();
      this.sampling = false;
    }
  }

  account(info: typeof this.totals): void {
    info.drawCalls += this.totals.drawCalls;
    info.triangles += this.totals.triangles;
  }
}
