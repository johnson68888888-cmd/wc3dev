// Hash of packages/kernels' Rust sources and manifest: `npm run wasm` stamps it on the generated module and
// wasm.test.ts compares.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const DIR = path.join(import.meta.dirname, '..', 'packages', 'kernels', 'rust');

/** SHA-256 (first 16 hex digits) over Cargo.toml, rustfmt.toml and every src/*.rs, in name order. */
export function rustSourceHash(): string {
  const h = createHash('sha256');
  const files = [
    'Cargo.toml',
    'rustfmt.toml',
    ...readdirSync(path.join(DIR, 'src'))
      .sort()
      .map((f) => `src/${f}`), // posix, so the hash matches on Windows
  ];
  for (const f of files) h.update(f).update(readFileSync(path.join(DIR, f)));
  return h.digest('hex').slice(0, 16);
}

/** The hash stamped on a generated module's second line. */
export const stampOf = (module: string): string | undefined => /^\/\/ source-hash: (\w+)$/m.exec(module)?.[1];
