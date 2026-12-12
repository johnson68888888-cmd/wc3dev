// The committed WebAssembly matches the kernels' Rust sources: rerun `npm run wasm` after editing them.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { rustSourceHash, stampOf } from './wasm-hash.ts';

test('packages/kernels/src/wasm-bytes.ts was built from the current Rust sources', () => {
  const module = readFileSync('packages/kernels/src/wasm-bytes.ts', 'utf8');
  expect(stampOf(module), 'run `npm run wasm`').toBe(rustSourceHash());
});
