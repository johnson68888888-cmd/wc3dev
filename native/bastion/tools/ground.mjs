// Read the web renderer's ground layers, per-map paths and domain soils once. Nothing here ships with the client.
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync as write } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { expectRealGPU, matchStarted } from '../../../e2e-utils.ts';
import { launchRealGPU } from '../../../scripts/browser.ts';
import { pageUrl } from '../../../scripts/serve.ts';

const dir = 'native/bastion/out/data/';
const web = 'shots/soil/';
const expose = {
  '/render/bake.ts': 'groundSet:GROUND_BAKED,surfaceSet:SURF',
  '/world/splat.ts': 'groundPaths:()=>[splatCPU,splatWidth.value]',
  '/world/domain-tex.ts': 'groundRealms:()=>[data,TEX_N,N]',
  '/trees/trees.ts': 'groundDead:DEAD',
  '/world/grass.ts': 'groundTufts:()=>[grown,aAt,aCol,aY,species],groundBlades:[13,7,4].map(meadowGeo)',
};
if (!process.argv.includes('--reuse'))
  await build({
    configFile: path.resolve('games/bastion3d/vite.config.ts'),
    logLevel: 'warn',
    plugins: [
      {
        name: 'ground-reader',
        enforce: 'pre',
        transform(src, id) {
          for (const [file, body] of Object.entries(expose))
            if (id.endsWith(file))
              return `${src.replace('const at = tufts(seed);', 'const at = tufts(seed);\ngrown = at.length;')}
${file.endsWith('grass.ts') ? 'let grown = 0;' : ''}
Object.assign(window,{${body}});`;
        },
      },
    ],
    build: { outDir: path.resolve(web) },
  });

// Halve with a box filter down to one texel, so the client uploads finished mip chains.
function chain(top, size) {
  const out = [top];
  for (let n = size; n > 1; n >>= 1) {
    const from = out.at(-1);
    const h = n >> 1;
    const to = new Uint8Array(h * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < h; x++)
        for (let c = 0; c < 4; c++) {
          const a = (2 * y * n + 2 * x) * 4 + c;
          to[(y * h + x) * 4 + c] = (from[a] + from[a + 4] + from[a + n * 4] + from[a + n * 4 + 4] + 2) >> 2;
        }
    out.push(to);
  }
  return Buffer.concat(out);
}

copyFileSync('games/bastion3d/src/assets/ground/grass.webp', `${dir}blades.webp`);
const browser = await launchRealGPU();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log(e.message));
  await page.goto(await pageUrl(`${web}bastion3d.html`));
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  await expectRealGPU(page);
  await page.locator('#b-start').dispatchEvent('click');
  await matchStarted(page);
  await page.evaluate(() => window.__dbg.allTextures());
  const layer = (set, map, k) =>
    page.evaluate(
      async ([set, map, k]) => {
        const { backend } = window.__dbg.renderer;
        const { texture } = backend.get((set === 'bark' ? window.surfaceSet : window.groundSet[set])[map]);
        const { width, height, depthOrArrayLayers: layers } = texture;
        if (k >= layers) return null;
        const usage = GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ;
        const buffer = backend.device.createBuffer({ size: 4 * width * height, usage });
        const enc = backend.device.createCommandEncoder();
        enc.copyTextureToBuffer({ texture, origin: [0, 0, k] }, { buffer, bytesPerRow: 4 * width }, [width, height, 1]);
        backend.device.queue.submit([enc.finish()]);
        await buffer.mapAsync(GPUMapMode.READ);
        const data = new Uint8Array(buffer.getMappedRange()).toBase64();
        buffer.destroy();
        return { width, format: texture.format, data };
      },
      [set, map, k],
    );
  for (const set of ['fine', 'coarse', 'bark'])
    for (const map of ['alb', 'nrm']) {
      const rows = [];
      for (let k = set === 'bark' ? 1 : 0; ; k++) {
        const img = await layer(set, map, k);
        if (!img) break;
        if (!img.format.startsWith('rgba8')) throw Error(img.format);
        rows.push(chain(new Uint8Array(Buffer.from(img.data, 'base64')), img.width));
      }
      write(`${dir}soil-${set}-${map}.mips`, Buffer.concat(rows));
      console.log(set, map, rows.length, rows[0].length);
    }
  const dead = await page.evaluate(() =>
    window.groundDead.map((g) => ({
      n: g.attributes.position.count,
      p: [...g.attributes.position.array],
      v: [...g.attributes.normal.array],
      ix: g.index ? [...g.index.array] : null,
    })),
  );
  const models = {};
  for (const [i, g] of dead.entries()) {
    const ix = new Uint32Array(g.ix ?? Array.from({ length: g.n }, (_, k) => k));
    for (let j = 0; j < ix.length; j += 3) [ix[j], ix[j + 1]] = [ix[j + 1], ix[j]];
    const parts = [new Float32Array(g.p), new Float32Array(g.v), new Float32Array(g.n * 2), ix];
    write(`${dir}snag${i}.meshbin`, Buffer.concat(parts.map((a) => Buffer.from(a.buffer))));
    models[`snag${i}`] = { n: g.n, index: ix.length };
  }
  const blades = await page.evaluate(() =>
    window.groundBlades.map((g) => ({
      n: g.attributes.position.count,
      parts: ['position', 'normal', 'uv'].map((k) => [...g.attributes[k].array]),
      ix: [...g.index.array],
    })),
  );
  for (const [i, g] of blades.entries()) {
    const parts = [...g.parts.map((a) => new Float32Array(a)), new Uint32Array(g.ix)];
    write(`${dir}turf${i}.meshbin`, Buffer.concat(parts.map((a) => Buffer.from(a.buffer))));
    models[`turf${i}`] = { n: g.n, index: g.ix.length };
  }
  const paths = {};
  const meadows = {};
  for (const line of readFileSync('native/bastion/data/core/maps.jsonl', 'utf8').trim().split('\n')) {
    const { id, map, n } = JSON.parse(line);
    const got = await page.evaluate(async (map) => {
      await window.__dbg.startGame(1, map);
      const [splat, width] = window.groundPaths();
      const [data, stride, n] = window.groundRealms();
      const own = new Uint8Array(n * n * 2);
      for (let z = 0; z < n; z++) own.set(data.subarray(z * stride * 2, (z * stride + n) * 2), z * n * 2);
      const [count, at, tint, y, kind] = window.groundTufts();
      const grass = [];
      for (let i = 0; i < count; i++)
        grass.push(...at.subarray(i * 4, i * 4 + 4), ...tint.subarray(i * 4, i * 4 + 4), y[i], kind[i]);
      const tufts = new Uint8Array(new Float32Array(grass).buffer).toBase64();
      return { splat: splat.toBase64(), width, own: own.toBase64(), n, tufts };
    }, map);
    if (got.n !== n) throw Error(`Map geometry changed: ${id}`);
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        '1024x1024',
        '-i',
        '-',
        `${dir + id}-paths.png`,
      ],
      { input: Buffer.from(got.splat, 'base64') },
    );
    write(`${dir + id}.realm`, Buffer.from(got.own, 'base64'));
    // Tufts keep their random order inside a 32 m cell, so a shorter count thins a far meadow evenly.
    const raw = Buffer.from(got.tufts, 'base64');
    const tufts = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    const cells = new Map();
    for (let k = 0; k < tufts.length; k += 10) {
      const [x, z, s, a, r, g, b, tall, y, kind] = tufts.subarray(k, k + 10);
      const key = `${Math.floor(x / 32)} ${Math.floor(z / 32)}`;
      if (!cells.has(key)) cells.set(key, []);
      const [cos, sin] = [Math.cos(a) * s, Math.sin(a) * s];
      cells.get(key).push(cos, 0, sin, x, 0, s * tall, 0, y, -sin, 0, cos, z, r, g, b, kind);
    }
    write(`${dir + id}.meadow`, Buffer.from(new Float32Array([...cells.values()].flat()).buffer));
    meadows[id] = [...cells].map(([key, list]) => [...key.split(' ').map(Number), list.length / 16]);
    // Where the web version paved its square. The client moves it to the keep.
    const splat = Buffer.from(got.splat, 'base64');
    const sum = [0, 0, 0];
    for (let k = 0; k < 1024 * 1024; k++) {
      const paved = splat[k * 4 + 2];
      if (paved < 200) continue;
      sum[0]++;
      sum[1] += k % 1024;
      sum[2] += k >> 10;
    }
    const at = (v) => (v / Math.max(1, sum[0]) / 1024 - 0.5) * got.width;
    paths[id] = [got.width, at(sum[1]), at(sum[2])];
    console.log(id, ...paths[id]);
  }
  write(`${dir}ground.json`, JSON.stringify({ paths, models, meadows }));
} finally {
  await browser.close();
}
