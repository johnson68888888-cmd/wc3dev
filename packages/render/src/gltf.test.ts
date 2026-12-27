// Model loader: block data leaves the page after the upload, while three still sees every level and its size.
import { CompressedTexture, RGBA_BPTC_Format } from 'three/webgpu';
import { expect, it } from 'vitest';
import { emptyTexture, freeAfterUpload, modelLoader } from './gltf.ts';
import type { ModelReader } from './model-reader.ts';

it('drops the blocks once the renderer reports the upload and keeps the level sizes', () => {
  const levels = [8, 4].map((n) => ({ data: new Uint8Array(n * n), width: n, height: n }));
  const tex = new CompressedTexture(levels, 8, 8, RGBA_BPTC_Format);
  freeAfterUpload(tex);
  expect(tex.mipmaps.map((m) => m.data.length)).toEqual([64, 16]);
  tex.onUpdate?.(tex);
  expect(tex.mipmaps.map((m) => [m.width, m.height, m.data.length])).toEqual([
    [8, 8, 0],
    [4, 4, 0],
  ]);
  expect(tex.onUpdate).toBeNull();
});

it('makes a texture of the final size whose blocks are still missing', () => {
  const tex = emptyTexture({ width: 8, height: 2, levels: 4 });
  expect(tex.mipmaps.map((m) => [m.width, m.height])).toEqual([
    [8, 2],
    [4, 1],
    [2, 1],
    [1, 1],
  ]);
  expect(tex.source.dataReady).toBe(false);
  expect(tex.version).toBeGreaterThan(0);
});

it('refuses a new file once it is done instead of never answering', async () => {
  const loader = modelLoader(
    () => Promise.reject(new Error('no renderer here')),
    () => Promise.resolve(),
  );
  await loader.done();
  await expect(loader.load('late.glb')).rejects.toThrow('late.glb');
});

it('yields before assembling a prefetched mesh and only assembles it once', async () => {
  const ready = Promise.withResolvers<void>();
  const tasks: string[] = [];
  const reader: ModelReader = {
    start() {},
    stop() {},
    read(url, job) {
      tasks.push(url);
      const json = '{"asset":{"version":"2.0"},"scenes":[{"nodes":[]}],"scene":0}';
      job.open(new TextEncoder().encode(json).buffer, []);
    },
  };
  const loader = modelLoader(
    () => Promise.reject(),
    () => Promise.resolve(),
    true,
    reader,
    () => ready.promise,
  );
  loader.start(['prefetched']);
  const model = loader.load('prefetched').then((m) => tasks.push(m.scene.type));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(tasks).toEqual(['prefetched']);
  ready.resolve();
  await model;
  await loader.done();
  expect(tasks).toEqual(['prefetched', 'Group']);
});
