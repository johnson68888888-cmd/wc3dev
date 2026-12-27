// Exercise the real loader protocol with controlled delivery order. No WebGPU or browser worker required.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { FromModelWorker, ToModelWorker } from './gltf-worker.ts';
import { MODEL_SOURCE, modelReader } from './model-reader.ts';

interface WorkerStub {
  onmessage(e: { data: FromModelWorker }): void;
  onerror(e: { message: string }): void;
  terminate(): void;
}

const { pool, sent } = vi.hoisted(() => ({ pool: [] as WorkerStub[], sent: [] as ToModelWorker[] }));

vi.mock('./gltf-worker.ts?worker&inline', () => ({
  default: class {
    onmessage = vi.fn();
    onerror = vi.fn();
    terminate = vi.fn();
    constructor() {
      pool.push(this);
    }
    postMessage(m: ToModelWorker): void {
      sent.push(m);
    }
  },
}));

function job() {
  return { open: vi.fn(), fill: vi.fn(async () => {}), fail: vi.fn() };
}

beforeEach(() => {
  vi.stubGlobal('location', { href: 'https://example.test/dir/' });
  vi.stubGlobal('fetch', async () => new Response(Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0)));
});

afterEach(() => {
  vi.unstubAllGlobals();
  pool.length = sent.length = 0;
  delete MODEL_SOURCE.lend;
  delete MODEL_SOURCE.find;
});

it('hands over an early mesh once, reads no duplicate files and starts textures only on demand', async () => {
  const r = modelReader(true);
  r.start(['gate.glb', 'gate.glb', 'wall.glb']);
  const a = job();
  const b = job();
  const model = new ArrayBuffer(5);
  pool[0].onmessage({ data: { id: 0, model, sizes: [] } });
  pool[1].onmessage({ data: { id: 1, model, sizes: [] } });
  await Promise.resolve();
  expect(sent.filter((m) => 'file' in m)).toEqual([
    { id: 0, file: 'https://example.test/dir/gate.glb' },
    { id: 1, file: 'https://example.test/dir/wall.glb' },
  ]);
  expect(sent.some((m) => 'textures' in m)).toBe(false);
  r.read('wall.glb', b);
  await Promise.resolve();
  expect(b.open).toHaveBeenCalledWith(model, []);
  r.read('gate.glb', a);
  await Promise.resolve();
  expect(a.open).toHaveBeenCalledTimes(1);
  expect(sent.filter((m) => 'textures' in m)).toHaveLength(pool.length);
  expect(sent.filter((m) => 'file' in m)).toHaveLength(2);
  r.stop();
  for (const w of pool) expect(w.terminate).toHaveBeenCalledOnce();
});

it('does not leave a second file waiting when a desktop read fails or the GPU upload rejects', async () => {
  const bytes = new ArrayBuffer(6);
  MODEL_SOURCE.lend = async (url, use) => {
    if (url === 'missing') throw new Error('no model');
    use(bytes);
  };
  const r = modelReader(true);
  const missing = job();
  const live = job();
  live.fill.mockRejectedValueOnce(new Error('upload'));
  r.start(['missing', 'live']);
  r.read('missing', missing);
  r.read('live', live);
  expect(sent).toContainEqual({ id: 1, file: bytes });
  pool[1].onmessage({ data: { id: 1, model: bytes, sizes: [] } });
  await vi.waitFor(() => expect(missing.fail).toHaveBeenCalledOnce());
  expect(live.open).toHaveBeenCalledOnce();
  expect(sent.filter((m) => 'textures' in m)).toHaveLength(pool.length);
  pool[1].onmessage({ data: { id: 1, image: 0, levels: [] } });
  await vi.waitFor(() => expect(live.fail).toHaveBeenCalledWith(new Error('upload')));
  r.stop();
});

it('reports a failed worker before the engine claims the mesh and also stops remaining workers', () => {
  const r = modelReader(false);
  r.start(['a']);
  pool[0].onerror({ message: 'worker lost' });
  const a = job();
  r.read('a', a);
  expect(a.fail).toHaveBeenCalledWith(new Error('worker lost'));
  for (const w of pool) expect(w.terminate).toHaveBeenCalledOnce();
});
