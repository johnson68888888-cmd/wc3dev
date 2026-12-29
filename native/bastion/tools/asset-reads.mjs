// Alternate old and new working sets through a single reusable buffer. This measures file reads, excluding uploads.
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

const buffer = Buffer.alloc(1024 * 1024);
function measure(files) {
  let bytes = 0;
  const start = performance.now();
  for (const file of files) {
    const fd = openSync(file, 'r');
    try {
      for (let n = readSync(fd, buffer); n > 0; n = readSync(fd, buffer)) bytes += n;
    } finally {
      closeSync(fd);
    }
  }
  return { bytes, ms: performance.now() - start };
}

// Limit drift under concurrent builds by reading both versions of one body before moving to the next one.
function paired(source, target, models) {
  const original = [];
  const packed = [];
  const keys = Object.keys(models).sort();
  const elapsed = (dir, key) => {
    const paths = [join(dir, `${key}.vat`)];
    if (models[key].vertices) paths.push(join(dir, `${key}.meshbin`));
    return measure(paths).ms;
  };
  for (let round = 0; round < 8; round++) {
    let old = 0;
    let next = 0;
    for (const [i, key] of keys.entries()) {
      const oldFirst = (i + round) % 2 === 0;
      if (oldFirst) old += elapsed(source, key);
      next += elapsed(target, key);
      if (!oldFirst) old += elapsed(source, key);
    }
    original.push(Math.round(old));
    packed.push(Math.round(next));
  }
  return { original, packed };
}

export function benchmark(source, target, list) {
  const before = [];
  const after = [];
  for (const file of list.files) {
    if (!/\.(vat|meshbin|png|bc7)$/.test(file)) continue;
    if (!list.skip.has(file)) after.push(join(target, file));
    if (!list.skip.has(file) || Object.hasOwn(list.aliases, file.slice(0, -4))) before.push(join(source, file));
  }
  const original = [];
  const packed = [];
  for (let i = 0; i < 4; i++) {
    if (i % 2) packed.push(measure(after));
    original.push(measure(before));
    if (!(i % 2)) packed.push(measure(after));
  }
  return { original, packed, pairedMs: paired(source, target, list.models) };
}
