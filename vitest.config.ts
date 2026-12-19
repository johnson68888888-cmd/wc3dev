// Vitest: logic tests of every package and game, in Node; long whole-game sim runs import natively (see NATIVE).
import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const ALL = ['packages/*/src/**/*.test.{ts,js}', 'games/*/src/**/*.test.{ts,js}', 'scripts/*.test.ts'];
/** Long whole-game sim runs: Node imports them natively (no Vite module runner, whose export getters cost the hot sim
 *  loop 2–3×; docs/notes/vitest.md). Only for tests whose imports need no Vite (no .tsx, `?url`, `import.meta.glob`,
 *  asset files): a file that needs one fails here with "Unknown file extension" or "glob is not a function". */
const NATIVE = [
  'games/bastion3d/src/sim/soak.test.ts',
  'games/bastion3d/src/zombies/spawn-paths.test.ts',
  'games/bastion3d/src/ai/deputy-run.test.ts',
  'games/bastion3d/src/dev/playtest.test.ts',
  'games/bastion3d/src/ai/full-run.test.ts',
  'games/bastion3d/src/scenario/rim.test.ts',
  'games/bastion3d/src/dev/loot-census.test.ts',
  'games/bastion3d/src/zombies/waves.test.ts',
  'games/bastion3d/src/ai/hero-days.test.ts',
  'games/bastion3d/src/buildings/garrison-aim.test.ts',
  'games/bastion3d/src/dev/siege-fixture.test.ts',
  'games/bastion3d/src/ai/hero-replay.test.ts',
  'games/bastion3d/src/sim/invariants.test.ts',
];
const missing = NATIVE.filter((f) => !existsSync(f));
if (missing.length) throw new Error(`vitest.config.ts NATIVE lists missing files: ${missing.join(', ')}`);

export default defineConfig({
  test: {
    // game modules keep module-level state: one fresh worker per file (explicit, which also silences the hint)
    isolate: true,
    // whole-suite parallel runs on a loaded gate host stretch 1 s sim tests past the 5 s default
    testTimeout: 30_000,
    projects: [
      { extends: true, test: { name: 'vite', include: ALL, exclude: NATIVE } },
      { extends: true, test: { name: 'native', include: NATIVE, experimental: { viteModuleRunner: false } } },
    ],
  },
});
