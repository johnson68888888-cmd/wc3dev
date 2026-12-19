// Swap a packed GLB's images for KTX2 in place: geometry bytes and vertex order stay as they were. See art/README.md.
// Command line: node games/bastion3d/tools/ktx2.mjs <file.glb>... rewrites the files (those already KTX2 are skipped).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { sharp } from './characters/deps.mjs';

/** ETC1S is kept where its PSNR (dB) reaches this, per map; the rest take UASTC, about five times the bytes. */
const ETC1S_FROM = { baseColor: 32, emissive: 32, normal: 36, metallicRoughness: 32 };
const ETC1S = '--encode basis-lz --clevel 3 --qlevel 255 --no-selector-rdo --no-endpoint-rdo'.split(' ');
const UASTC = '--encode uastc --uastc-quality 2 --uastc-rdo --uastc-rdo-l 1.5 --zstd 19'.split(' ');
const BASISU = 'KHR_texture_basisu';

function ktx(args) {
  const bin = process.env.KTX_CLI;
  if (!bin) throw Error('Set KTX_CLI to the ktx executable of KTX-Software 4.4 or later');
  return new Promise((done, fail) => {
    const p = spawn(bin, args);
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => (code ? fail(Error(`ktx ${args.join(' ')}\n${out}`)) : done(out)));
  });
}

/** One image (PNG, JPEG or WebP bytes) as KTX2 with box-filtered mips; `use` is the glTF slot without "Texture". */
async function encode(image, use) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ktx2-'));
  const png = path.join(dir, 'in.png');
  const out = path.join(dir, 'out.ktx2');
  const [format, tf] = /baseColor|emissive/.test(use) ? ['R8G8B8_SRGB', 'srgb'] : ['R8G8B8_UNORM', 'linear'];
  const create = async (how) => {
    const fixed = ['--format', format, '--assign-tf', tf, '--generate-mipmap', '--mipmap-filter', 'box'];
    const log = await ktx(['create', ...fixed, ...how, '--compare-psnr', png, out]);
    return Number(/PSNR[^\d]*([\d.]+)/i.exec(log)?.[1]);
  };
  try {
    await sharp(image).removeAlpha().png().toFile(png);
    if ((await create(ETC1S)) < ETC1S_FROM[use]) await create(UASTC);
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
}

function read(glb) {
  const at = 20 + glb.readUInt32LE(12);
  return { doc: JSON.parse(glb.toString('utf8', 20, at)), bin: glb.subarray(at + 8, at + 8 + glb.readUInt32LE(at)) };
}
/** Image index -> the first material slot that samples it. */
function uses(doc) {
  const out = [];
  const visit = (o) => {
    for (const [key, v] of Object.entries(o ?? {})) {
      if (key.endsWith('Texture')) {
        const t = doc.textures[v.index];
        out[t.extensions?.EXT_texture_webp?.source ?? t.source] ??= key.slice(0, -7);
      } else if (typeof v === 'object') visit(v);
    }
  };
  visit(doc.materials);
  return out;
}
function write(doc, parts) {
  let size = 0;
  const bin = [];
  for (const [view, data] of parts) {
    view.byteOffset = size;
    view.byteLength = data.length;
    const pad = -data.length & 7;
    bin.push(data, Buffer.alloc(pad));
    size += data.length + pad;
  }
  doc.buffers[0].byteLength = size;
  const text = Buffer.from(JSON.stringify(doc));
  const json = Buffer.concat([text, Buffer.alloc(-text.length & 3, ' ')]);
  const u32 = (...v) => Buffer.from(Uint32Array.from(v).buffer);
  const total = 28 + json.length + size;
  const head = u32(0x46546c67, 2, total, json.length, 0x4e4f534a);
  return Buffer.concat([head, json, u32(size, 0x004e4942), ...bin]);
}
/** The GLB with every image replaced by `make(image bytes, use, index)`; default: `encode`. */
export async function toKtx2(glb, make = encode) {
  const { doc, bin } = read(glb);
  if (doc.images.every((i) => i.mimeType === 'image/ktx2')) return glb;
  const use = uses(doc);
  const parts = new Map();
  for (const view of doc.bufferViews) {
    const at = view.extensions?.EXT_meshopt_compression ?? view;
    const from = at.byteOffset ?? 0;
    parts.set(at, bin.subarray(from, from + at.byteLength));
  }
  await Promise.all(
    doc.images.map(async (image, i) => {
      const view = doc.bufferViews[image.bufferView];
      parts.set(view, await make(parts.get(view), use[i], i));
      image.mimeType = 'image/ktx2';
    }),
  );
  for (const t of doc.textures) {
    const source = t.extensions?.EXT_texture_webp?.source ?? t.source;
    delete t.source;
    t.extensions = { [BASISU]: { source } };
  }
  const kept = (list = []) => [...list.filter((e) => e !== 'EXT_texture_webp'), BASISU].sort();
  doc.extensionsUsed = kept(doc.extensionsUsed);
  doc.extensionsRequired = kept(doc.extensionsRequired);
  return write(doc, parts);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  for (const file of process.argv.slice(2)) {
    const before = fs.readFileSync(file);
    const after = await toKtx2(before);
    fs.writeFileSync(file, after);
    console.log(file, before.length, after.length);
  }
