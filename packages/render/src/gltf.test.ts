// Model loader: block data leaves the page after the upload, while three still sees every level and its size.
import { CompressedTexture, RGBA_BPTC_Format } from 'three/webgpu';
import { expect, it } from 'vitest';
import { freeAfterUpload } from './gltf.ts';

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
