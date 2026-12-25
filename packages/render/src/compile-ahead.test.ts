// compileAhead: every object built once over short slices, pipelines asked for in parallel, nothing sent to the GPU,
// the renderer's own functions back in place afterwards, no work on the WebGL backend.
import { Object3D, type WebGPURenderer } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { compileAhead, compileLate, markLate } from './compile-ahead.ts';

function fake(objects: number, gpu = true) {
  const things = Array.from({ length: objects }, (_, i) => ({ i }));
  const log = { built: [] as number[], submitted: 0, waited: 0, shadows: 0 };
  const backend = { isWebGPUBackend: gpu, draw: () => void log.submitted++ };
  const r = {
    backend,
    _nodes: { nodeFrame: { update: () => {} }, updateBefore: () => void log.shadows++ },
    _objects: { get: (o: object) => o },
    _pipelines: {
      getForRender: (o: { i: number }, jobs: Promise<void>[] | null = null) => {
        log.built.push(o.i);
        jobs?.push(Promise.resolve().then(() => void log.waited++));
      },
    },
    _currentRenderContext: null,
    _renderObjectDirect(o: { i: number }) {
      r._pipelines.getForRender(o);
      backend.draw();
    },
  };
  const draw = (): void => {
    for (const o of things) r._renderObjectDirect(o);
  };
  return { r, log, draw, renderer: r as unknown as WebGPURenderer };
}

describe('compileAhead', () => {
  it('builds everything in one go by default, without drawing, and waits for the pipelines', async () => {
    const { log, draw, renderer } = fake(5);
    await compileAhead(renderer, draw);
    expect(log).toEqual({ built: [0, 1, 2, 3, 4], submitted: 0, waited: 5, shadows: 0 });
  });

  it('builds at least one object a slice and none twice', async () => {
    const { log, draw, renderer } = fake(4);
    let pauses = 0;
    await compileAhead(renderer, draw, { ms: () => -1, pause: async () => void pauses++ });
    expect(log.built).toEqual([0, 1, 2, 3]);
    expect(pauses).toBe(3);
    // built objects still refresh what they depend on (shadow maps): 1 + 2 + 3
    expect(log.shadows).toBe(6);
  });

  it('puts the renderer back, also when the draw throws', async () => {
    const { r, renderer, draw } = fake(1);
    const before = [r._renderObjectDirect, r._pipelines.getForRender, r.backend.draw];
    const now = (): unknown[] => [r._renderObjectDirect, r._pipelines.getForRender, r.backend.draw];
    await compileAhead(renderer, draw);
    expect(now()).toEqual(before);
    const lost = compileAhead(renderer, () => {
      throw new Error('lost');
    });
    await expect(lost).rejects.toThrow('lost');
    expect(now()).toEqual(before);
  });

  it('keeps every pass away from the canvas while it builds, so the picture on it stays', async () => {
    const { r, renderer } = fake(1);
    class Context {
      canvas = { width: 8, height: 4 };
      getConfiguration = () => ({ format: 'rgba8unorm', usage: 16 });
      getCurrentTexture(): unknown {
        return 'canvas';
      }
    }
    const context = new Context();
    const log: string[] = [];
    const createTexture = (d: { size: number[] }) => {
      log.push(`made ${d.size}`);
      return { width: d.size[0], height: d.size[1], destroy: () => log.push('gone') };
    };
    Object.assign(r.backend, { context, device: { createTexture } });
    const seen: unknown[] = [];
    await compileAhead(renderer, () => void seen.push(context.getCurrentTexture(), context.getCurrentTexture()));
    expect(seen).not.toContain('canvas');
    expect(log).toEqual(['made 8,4', 'gone']);
    expect(context.getCurrentTexture()).toBe('canvas');
  });

  it('does nothing on the WebGL backend', async () => {
    const { log, draw, renderer } = fake(2, false);
    await compileAhead(renderer, draw);
    expect(log.built).toEqual([]);
  });
});

it('compileLate builds marked objects in the background, also below a marked parent, and leaves others alone', () => {
  const asked: unknown[] = [];
  const r = { _pipelines: { getForRender: (_: unknown, jobs: unknown = null) => void asked.push(jobs) } };
  compileLate(r as unknown as WebGPURenderer);
  const root = new Object3D();
  markLate(root);
  const child = new Object3D();
  root.add(child);
  for (const object of [root, child, new Object3D()]) r._pipelines.getForRender({ object });
  expect(asked).toEqual([[], [], null]);
});
