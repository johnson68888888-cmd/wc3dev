// Vitest: logic tests of every package and game, in Node.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.{ts,js}', 'games/*/src/**/*.test.{ts,js}', 'scripts/*.test.ts'],
    // game modules keep module-level state: one fresh worker per file (explicit, which also silences the hint)
    isolate: true,
  },
});
