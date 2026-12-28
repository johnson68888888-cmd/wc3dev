// Read every finished building of the web game once: levels, upgrade sections, moving parts and baked shade.
import { execFileSync } from 'node:child_process';
import { copyFileSync as copy, existsSync, writeFileSync as write } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { launchRealGPU } from '../../../scripts/browser.ts';
import { pageUrl } from '../../../scripts/serve.ts';

const dir = 'native/bastion/out/data/';
const web = 'shots/works/';
if (!process.argv.includes('--reuse'))
  await build({
    configFile: path.resolve('games/bastion3d/vite.config.ts'),
    logLevel: 'warn',
    plugins: [
      {
        name: 'works-reader',
        enforce: 'pre',
        transform(src, id) {
          if (id.endsWith('/buildings/building-finish.ts')) return src.replace(/(`Tripo \$\{)key(\}`)/, '$1model$2');
          if (id.endsWith('/buildings/building-glb.ts')) return `${src}\nObject.assign(window,{works:studyModels});`;
          if (id.endsWith('/buildings/building-lod.ts')) return `${src}\nObject.assign(window,{worksFar:levels});`;
        },
      },
    ],
    build: { outDir: path.resolve(web) },
  });

const CORE = new RegExp(
  '^(cc|house|saw|dock|tower|frost|ballista|catapult|warehouse|altar|barracks|well|brazier|shop|' +
    'mercenaryCamp|lordAltar|gate|wall|swall|blade|skiff|portcullis|gun|hive|nest|totem|pit|spike|pool)',
);
const SETS = ['BaseColor', 'Normal', 'MetallicRoughness'];
// The numbers the texture files carry in the two source folders.
const LAYERS = [
  [0, 2, 1],
  [1, 0, 2],
];
const bytes = (text) => new Uint8Array(Buffer.from(text, 'base64')).buffer;
const floats = (text) => new Float32Array(bytes(text));
const whole = (text) => new Uint32Array(bytes(text));
const shapes = new Map();
const table = {};
const paints = new Set();

// Keep the vertices either detail level uses. The client winds triangles the other way round.
function shape(g) {
  const ids = new Map();
  const [near, far] = [g.near, g.far].map((text) => {
    const from = whole(text);
    const ix = new Uint32Array(from.length);
    for (let i = 0; i < from.length; i++) {
      const v = from[i];
      if (!ids.has(v)) ids.set(v, ids.size);
      ix[i + [0, 1, -1][i % 3]] = ids.get(v);
    }
    return ix;
  });
  const pick = (text, from, to = from) => {
    const a = floats(text);
    const out = new Float32Array(ids.size * to);
    for (const [v, i] of ids) for (let k = 0; k < to; k++) out[i * to + k] = k < from ? a[v * from + k] : 0;
    return out;
  };
  const at = pick(g.position, 3);
  const parts = [
    at,
    pick(g.normal, 3),
    pick(g.tangent, 4),
    pick(g.uv, 2),
    pick(g.color, 3).filter((_, i) => i % 3 === 0),
  ];
  const name = `works-${shapes.size}`;
  write(`${dir}${name}.bin`, Buffer.concat([...parts, near, far].map((a) => Buffer.from(a.buffer))));
  let top = 0;
  for (const i of near) top = Math.max(top, at[i * 3 + 1]);
  return { mesh: name, n: ids.size, near: near.length, far: far.length, top };
}

const browser = await launchRealGPU();
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log(e.message));
  await page.goto(await pageUrl(`${web}bastion3d.html`));
  await page.waitForFunction(() => window.works, null, { timeout: 60000 });
  const keys = await page.evaluate(() => {
    window.worksSeen = [];
    return [...window.works.keys()];
  });
  for (const key of keys.filter((k) => CORE.test(k))) {
    const parts = await page.evaluate((key) => {
      const pack = (a) => new Uint8Array(new a.constructor(a).buffer).toBase64();
      return window.works.get(key).map(({ geo, mat }) => {
        const seen = window.worksSeen.indexOf(geo);
        const row = { paint: mat.name.slice(6), traits: mat.userData, seen };
        if (seen >= 0) return row;
        row.seen = window.worksSeen.push(geo) - 1;
        const [near, far] = window.worksFar.get(geo);
        row.geo = { near: pack(near.array), far: pack(far.array) };
        for (const k of ['position', 'normal', 'tangent', 'uv', 'color']) row.geo[k] = pack(geo.attributes[k].array);
        return row;
      });
    }, key);
    table[key] = parts.map(({ paint, traits, seen, geo }) => {
      if (geo) shapes.set(seen, shape(geo));
      paints.add(paint);
      return { ...shapes.get(seen), paint, traits };
    });
    console.log(key, table[key].map((p) => `${p.paint}:${p.near / 3}/${p.far / 3}`).join(' '));
  }
} finally {
  await browser.close();
}
for (const paint of paints) {
  const from = ['buildings', 'terrain'].map((d) => `art/${d}/${paint}/`).find((d) => existsSync(d));
  for (const [i, set] of SETS.entries()) {
    const name = `${from}${set}-${LAYERS[from.includes('terrain') ? 1 : 0][i]}.webp`;
    if (i) copy(name, `${dir}${paint}${set}-${[0, 2, 1][i]}.webp`);
    else if (!existsSync(`${dir}${paint}.png`))
      execFileSync(
        'ffmpeg',
        [
          '-v',
          'error',
          '-y',
          '-i',
          name,
          '-vf',
          "scale='min(2048,iw)':-1:flags=lanczos",
          '-frames:v',
          '1',
          `${dir}${paint}.png`,
        ],
        { windowsHide: true },
      );
  }
}
write(`${dir}works.json`, JSON.stringify(table));
