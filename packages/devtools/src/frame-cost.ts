// Frame cost including GPU work: draw, wait for the GPU queue to drain, repeat; for in-browser perf checks.

/** The parts of a three renderer frameCost reads: backend (WebGPU device or WebGL 2 context) and draw stats. */
export interface FrameCostSource {
  backend: unknown;
  info: { render: { drawCalls: number; triangles: number } };
}

export interface FrameCost {
  /** Mean and worst frame time, ms, after the first `warm` frames. */
  ms: number;
  max: number;
  /** Triangles and draw calls of the last frame. */
  tris: number;
  calls: number;
}

/** Waits until the GPU has finished the submitted work (WebGPU queue, or gl.finish on the WebGL 2 backend). */
async function gpuIdle(r: FrameCostSource): Promise<void> {
  const b = r.backend as { device?: GPUDevice; gl?: WebGL2RenderingContext };
  if (b.device) await b.device.queue.onSubmittedWorkDone();
  else b.gl?.finish();
}

/** Times `frames` calls of `draw` (render one frame), each until the GPU is idle; the first `warm` are dropped. */
export async function frameCost(r: FrameCostSource, frames: number, draw: () => void, warm = 5): Promise<FrameCost> {
  const ts: number[] = [];
  for (let k = 0; k < frames; k++) {
    const a = performance.now();
    draw();
    await gpuIdle(r);
    ts.push(performance.now() - a);
  }
  const t = ts.slice(warm);
  const { triangles: tris, drawCalls: calls } = r.info.render;
  return { ms: t.reduce((x, y) => x + y, 0) / t.length, max: Math.max(...t), tris, calls };
}
