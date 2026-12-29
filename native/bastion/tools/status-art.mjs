// Pack the Tripo status paintings at both HUD densities. Keep source pixels independent of the menu scale.
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { load, save } from './trees-pixels.mjs';

const keys = ['unpowered', 'switchedOff', 'overdrive', 'furnace', 'scorched'];
const inputs = keys.map((key) => `art/siege/status/${key}.jpeg`);

function atlas(size, file) {
  const line = size * 4;
  const width = size * keys.length;
  const sheet = Buffer.alloc(width * line);
  for (const [i, source] of inputs.entries()) {
    const pixels = load(source, size);
    for (let y = 0; y < size; y++) pixels.copy(sheet, (y * keys.length + i) * line, y * line, (y + 1) * line);
  }
  save(file, sheet, width, size);
}

export function statuses() {
  const out = 'native/bastion/out/data/status-art.webp';
  const date = Math.max(...[...inputs, import.meta.filename].map((file) => statSync(file).mtimeMs));
  if (!existsSync(out) || statSync(out).mtimeMs < date) atlas(288, out);
}

if (import.meta.main) {
  mkdirSync(process.argv[2], { recursive: true });
  for (const size of [32, 144, 288]) atlas(size, `${process.argv[2]}/status-${size}.png`);
}
