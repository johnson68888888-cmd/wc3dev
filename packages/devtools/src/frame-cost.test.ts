// frameCost: waits for the GPU after every draw (WebGPU queue or gl.finish), drops warm-up frames, reads stats.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { frameCost } from './frame-cost.ts';

afterEach(() => vi.restoreAllMocks());

/** performance.now advancing by the given frame times, two reads per frame. */
function clock(frames: number[]): void {
  const reads = frames.flatMap((ms, i) => [i * 1000, i * 1000 + ms]);
  let k = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => reads[k++] as number);
}

describe('frameCost', () => {
  it('averages after the warm-up frames and waits for the WebGPU queue each frame', async () => {
    clock([50, 50, 10, 20, 30]);
    const done = vi.fn(async () => {});
    const r = {
      backend: { device: { queue: { onSubmittedWorkDone: done } } },
      info: { render: { drawCalls: 7, triangles: 9 } },
    };
    const draw = vi.fn();
    expect(await frameCost(r, 5, draw, 2)).toEqual({ ms: 20, max: 30, tris: 9, calls: 7 });
    expect(draw).toHaveBeenCalledTimes(5);
    expect(done).toHaveBeenCalledTimes(5);
  });

  it('calls gl.finish on the WebGL 2 backend', async () => {
    clock([5, 5]);
    const finish = vi.fn();
    const r = { backend: { gl: { finish } }, info: { render: { drawCalls: 1, triangles: 1 } } };
    await frameCost(r, 2, () => {}, 0);
    expect(finish).toHaveBeenCalledTimes(2);
  });
});
