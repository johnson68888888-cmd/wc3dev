// Benchmarks (*.bench.ts): native import instead of the Vite module runner, whose export getters double sim cost.
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { include: ['games/*/src/**/*.bench.ts'], experimental: { viteModuleRunner: false } },
});
