import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['packages/*/src/**/*.test.{ts,js}', 'games/*/src/**/*.test.{ts,js}'] },
});
