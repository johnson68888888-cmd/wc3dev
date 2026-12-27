// Read the map's individual tileable material layers, never rendered scene images.
import { writeFileSync } from 'node:fs';
export async function saveSurface(page, dir) {
  for (const key of ['dirt', 'grass', 'cobble', 'needles']) {
    const img = await page.evaluate(async (key) => {
      const backend = window.__dbg.renderer.backend;
      const dev = backend.device;
      const { tx, layer } = window.duelPaint(key);
      const texture = backend.get(tx.alb).texture;
      if (!texture.format.includes('rgba8')) throw Error(texture.format);
      const { width, height } = texture;
      const size = 4 * width * height;
      const buffer = dev.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = dev.createCommandEncoder();
      enc.copyTextureToBuffer(
        { texture, origin: [0, 0, layer] },
        { buffer, bytesPerRow: 4 * width, rowsPerImage: height },
        [width, height, 1],
      );
      dev.queue.submit([enc.finish()]);
      await buffer.mapAsync(GPUMapMode.READ);
      const out = new Uint8Array(buffer.getMappedRange()).toBase64();
      buffer.unmap();
      buffer.destroy();
      return out;
    }, key);
    writeFileSync(`${dir + key}.rgba`, Buffer.from(img, 'base64'));
  }
  const fir = await page.evaluate(() => {
    const g = window.duelPine;
    function bytes(attr) {
      return new Uint8Array(attr.array.buffer, attr.array.byteOffset, attr.array.byteLength).toBase64();
    }
    return {
      n: g.attributes.position.count,
      data: ['position', 'normal', 'uv'].map((k) => bytes(g.attributes[k])),
      ix: [...g.index.array],
    };
  });
  const idx = new Uint32Array(fir.ix);
  for (let j = 0; j < idx.length; j += 3) [idx[j], idx[j + 1]] = [idx[j + 1], idx[j]];
  writeFileSync(
    `${dir}distant.meshbin`,
    Buffer.concat([...fir.data.map((buf) => Buffer.from(buf, 'base64')), Buffer.from(idx.buffer)]),
  );
  writeFileSync(`${dir}distant.json`, JSON.stringify({ n: fir.n, index: idx.length }));
  console.log('Distant fir', fir.n, idx.length / 3);
}
