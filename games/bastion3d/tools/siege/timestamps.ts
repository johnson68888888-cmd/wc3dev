// Sum actual render and compute passes. Never infer device time from frame or queue latency.
// Resolve at batch boundaries in queue order. Nothing maps, waits or polls the device in the sampling window.
import type { JSHandle, Page } from '@playwright/test';
export type PassTimes = { renderMs: number; computeMs: number; draws: number; computes: number };
type Pair = { row: PassTimes; compute: boolean };
type Batch = { buffer: GPUBuffer; pairs: Pair[] };

function queryStorage() {
  const device = (window.__dbg.renderer.backend as unknown as { device: GPUDevice }).device;
  if (!device?.features.has('timestamp-query')) throw Error('WebGPU timestamp-query is required for --profile');
  const slots = 4096;
  const querySet = device.createQuerySet({ type: 'timestamp', count: slots });
  const staging = device.createBuffer({
    size: slots * 8,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
  });
  const batches: Batch[] = [];
  let pairs: Pair[] = [];
  function flush() {
    if (!pairs.length) return;
    const size = pairs.length * 16;
    const buffer = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const cmd = device.createCommandEncoder();
    cmd.resolveQuerySet(querySet, 0, pairs.length * 2, staging, 0);
    cmd.copyBufferToBuffer(staging, 0, buffer, 0, size);
    device.queue.submit([cmd.finish()]);
    batches.push({ buffer, pairs });
    pairs = [];
  }
  async function read(batch: Batch) {
    const { buffer } = batch;
    await buffer.mapAsync(GPUMapMode.READ);
    const raw = new BigUint64Array(buffer.getMappedRange());
    for (let i = 0; i < batch.pairs.length; i++) {
      const { row, compute } = batch.pairs[i];
      const start = raw[i * 2];
      const end = raw[i * 2 + 1];
      if (!start || end < start) throw Error('Missing or inverted WebGPU timestamp');
      const ms = Number(end - start) / 1e6;
      if (compute) {
        row.computeMs += ms;
        row.computes++;
      } else {
        row.renderMs += ms;
        row.draws++;
      }
    }
    buffer.unmap();
  }
  return {
    querySet,
    pairs: () => pairs,
    flushFull() {
      if (pairs.length * 2 >= slots * 0.75) flush();
    },
    async finish() {
      try {
        flush();
        await Promise.all(batches.map(read));
      } finally {
        for (const { buffer } of batches) buffer.destroy();
        staging.destroy();
        querySet.destroy();
      }
    },
  };
}

function attachTimer(storage: ReturnType<typeof queryStorage>) {
  const proto = GPUCommandEncoder.prototype;
  const render = proto.beginRenderPass;
  const compute = proto.beginComputePass;
  const { querySet } = storage;
  let current: PassTimes | undefined;
  function stamp<T extends GPURenderPassDescriptor | GPUComputePassDescriptor>(desc: T, isCompute: boolean): T {
    if (!current) return desc;
    if (desc.timestampWrites) throw Error('A second GPU profiler is already active');
    const pairs = storage.pairs();
    const i = pairs.length * 2;
    if (i >= querySet.count) throw Error('Too many passes for one query batch');
    pairs.push({ row: current, compute: isCompute });
    const timestampWrites = { querySet, beginningOfPassWriteIndex: i, endOfPassWriteIndex: i + 1 };
    return { ...desc, timestampWrites };
  }
  proto.beginRenderPass = function (desc) {
    return render.call(this, stamp(desc, false));
  };
  proto.beginComputePass = function (desc = {}) {
    return compute.call(this, stamp(desc, true));
  };

  return {
    begin(row: PassTimes) {
      current = row;
    },
    end() {
      current = undefined;
      storage.flushFull();
    },
    async finish() {
      proto.beginRenderPass = render;
      proto.beginComputePass = compute;
      await storage.finish();
    },
  };
}

export type GpuTimer = ReturnType<typeof attachTimer>;

export async function gpuTimer(page: Page): Promise<JSHandle<GpuTimer>> {
  const storage = await page.evaluateHandle(queryStorage);
  try {
    return await page.evaluateHandle(attachTimer, storage);
  } finally {
    await storage.dispose();
  }
}
