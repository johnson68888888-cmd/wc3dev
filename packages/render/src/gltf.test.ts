// Model loader: block data leaves the page after the upload, while three still sees every level and its size.
import { CompressedTexture, RGBA_BPTC_Format } from 'three/webgpu';
import { expect, it } from 'vitest';
import { emptyTexture, freeAfterUpload, modelLoader } from './gltf.ts';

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
