// compileAhead: every object built once over short slices, pipelines asked for in parallel, nothing sent to the GPU,
// the renderer's own functions back in place afterwards, no work on the WebGL backend.
import { BufferGeometry, InstancedMesh, MeshBasicMaterial, Object3D, type WebGPURenderer } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { compileAhead, compileLate, LATE, markLate, warmLate } from './compile-ahead.ts';

class Bindings {
  freed: object[] = [];
  drawn = new Set<object>();
  has = (o: object): boolean => this.drawn.has(o);
  deleteForRender(o: object): void {
    this.freed.push(o);
  }
}
function fake(objects: number, gpu = true) {
  const things = Array.from({ length: objects }, (_, i) => ({ i }));
  const log = { built: [] as number[], submitted: 0, waited: 0, shadows: 0 };
  const backend = {
    isWebGPUBackend: gpu,
    draw: () => void log.submitted++,
    getRenderCacheKey: (o: { layout?: string }) => o.layout ?? '',
  };
  const r = {
    backend,
    _nodes: {
      nodeFrame: { update: () => {} },
      updateBefore: () => void log.shadows++,
      nodeBuilderCache: new Map<unknown, boolean>(),
    },
    _bindings: new Bindings(),
    _objects: { get: (o: object) => o },
    _pipelines: {
      getForRender: (o: { i: number }, jobs: Promise<void>[] | null = null) => {
        log.built.push(o.i);
        jobs?.push(Promise.resolve().then(() => void log.waited++));
      },
    },
    _currentRenderContext: null,
    _renderObjectDirect(o: { i: number; initialCacheKey?: number }) {
      r._nodes.nodeBuilderCache.set(o.initialCacheKey, true);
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

it('readies one object of each pipeline when told what is built, also over several calls', async () => {
  const { r, log, renderer } = fake(0);
  const kinds = new Set<string>();
  const slices = { ms: () => 1000, pause: async () => {}, kinds };
  const things = ['a', 'a', 'b', 'a'].map((layout, i) => ({ i, initialCacheKey: i === 3 ? 2 : 1, layout }));
  const draw = (): void => {
    for (const o of things) r._renderObjectDirect(o);
  };
  await compileAhead(renderer, draw, slices);
  expect(log.built).toEqual([0, 2, 3]);
  things.push({ i: 4, initialCacheKey: 1, layout: 'b' }, { i: 5, initialCacheKey: 3, layout: 'b' });
  await compileAhead(renderer, draw, slices);
  expect(log.built).toEqual([0, 2, 3, 5]);
  // the shader went with its last object: it is built again
  r._nodes.nodeBuilderCache.clear();
  await compileAhead(renderer, draw, slices);
  expect(log.built).toEqual([0, 2, 3, 5, 0, 3, 5]);
  // three frees what an object shares only if it was drawn
  r._bindings.drawn.add(things[0]);
  for (const o of things) r._bindings.deleteForRender(o);
  expect(r._bindings.freed).toEqual([things[0]]);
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

it('marked objects enter the frames one after another once their turn costs too much, unmarked ones at once', () => {
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const drawn: Object3D[] = [];
  const nodeFrame = { frameId: 1 };
  const r = {
    _nodes: { nodeFrame },
    _objects: { get: (o: object) => o },
    _pipelines: { getForRender: () => {} },
    _renderObjectDirect: (o: Object3D) => {
      if (!drawn.includes(o)) clock += 10;
      drawn.push(o);
    },
  };
  compileLate(r as unknown as WebGPURenderer);
  const [a, b, plain] = [new Object3D(), new Object3D(), new Object3D()];
  for (const o of [a, b]) markLate(o);
  const frame = (): Object3D[] => {
    drawn.length = 0;
    for (const o of [a, b, plain]) r._renderObjectDirect(o);
    nodeFrame.frameId++;
    return [...drawn];
  };
  const { waited } = LATE;
  expect(frame()).toEqual([a, plain]);
  expect(LATE.waited).toBe(waited + 1);
  expect(frame()).toEqual([a, b, plain]);
  expect(frame()).toEqual([a, b, plain]);
  expect(LATE.waited).toBe(waited + 1);
  vi.restoreAllMocks();
});

it('returns a preheated empty pool to its live shot even before the first pass', () => {
  const mesh = new InstancedMesh(new BufferGeometry(), new MeshBasicMaterial(), 10);
  mesh.count = 0;
  mesh.visible = false;
  const ready = warmLate(mesh);
  expect([mesh.visible, mesh.frustumCulled, mesh.count]).toEqual([true, false, 1]);
  expect(ready()).toBe(false);
  expect(ready(true)).toBe(true);
  expect([mesh.visible, mesh.frustumCulled, mesh.count]).toEqual([false, true, 0]);
  mesh.count = 5;
  expect(ready()).toBe(true);
  expect(mesh.count).toBe(5);
});

it('warms a late army one pass at a time, drawing nothing until every pipeline is ready', async () => {
  const root = new Object3D();
  const [a, b, plain] = [new Object3D(), new Object3D(), new Object3D()];
  root.add(a, b);
  let clock = 0;
  const timer = vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const nodeFrame = { frameId: 0 };
  const work = Promise.withResolvers<void>();
  const compiled: Object3D[] = [];
  const submitted: Object3D[] = [];
  const r = {
    _nodes: { nodeFrame },
    _objects: { get: (o: Object3D) => o },
    backend: { draw: (o: Object3D) => void submitted.push(o) },
    _pipelines: { getForRender: (_: { object: Object3D }, jobs?: Promise<void>[]) => jobs?.push(work.promise) },
    _renderObjectDirect: (object: Object3D) => {
      r._pipelines.getForRender({ object });
      compiled.push(object);
      r.backend.draw(object);
      clock += 6;
    },
  };
  compileLate(r as unknown as WebGPURenderer);
  const ready = warmLate(root);
  const frame = (): void => {
    nodeFrame.frameId++;
    for (const o of [a, b, plain]) r._renderObjectDirect(o);
  };
  try {
    expect(ready()).toBe(false);
    frame();
    expect(ready()).toBe(false);
    frame();
    expect(ready()).toBe(false);
    expect(compiled).toEqual([a, plain, b, plain]);
    work.resolve();
    await Promise.all([work.promise]);
    await Promise.resolve();
    frame();
    expect(submitted).toEqual([plain, plain, plain]);
    expect(ready()).toBe(true);
    frame();
    expect(submitted.slice(-3)).toEqual([a, b, plain]);
  } finally {
    timer.mockRestore();
  }
});
