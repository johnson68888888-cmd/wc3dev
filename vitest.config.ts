// Vitest: logic tests of every package and game, in Node; sim-heavy tests import natively (see LONG and NATIVE), the
// rest share worker processes unless a test could leave something behind for the next file (see OWN_MARKS).
import { existsSync, globSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import { TESTS } from './scripts/test-cache.ts';

/** Test files scripts/check.ts leaves out: unchanged since they passed (scripts/test-cache.ts). */
const SKIP: string[] = process.env.VITEST_SKIP_LIST
  ? JSON.parse(readFileSync(process.env.VITEST_SKIP_LIST, 'utf8'))
  : [];
const PAGE = 'scripts/vitest-page.ts';
/** Long whole-game sim runs (left out of check:quick): Node imports them natively (no Vite module runner, whose export
 *  getters cost the hot sim loop 2–3×; docs/notes/vitest.md). Only for tests whose imports need no Vite (no .tsx,
 *  `?url`, `import.meta.glob`, asset files): a file that needs one fails here with "Unknown file extension" or "glob
 *  is not a function". */
const LONG = [
  'games/bastion3d/src/sim/soak.test.ts',
  'games/bastion3d/src/zombies/spawn-paths.test.ts',
  'games/bastion3d/src/zombies/spawn-paths-huge.test.ts',
  'games/bastion3d/src/zombies/spawn-paths-giant.test.ts',
  'games/bastion3d/src/zombies/spawn-paths-extra.test.ts',
  'games/bastion3d/src/world/front-grid.test.ts',
  'games/bastion3d/src/ai/deputy-run.test.ts',
  'games/bastion3d/src/ai/deputy-city-survival.test.ts',
  'games/bastion3d/src/ai/deputy-hero-survival.test.ts',
  'games/bastion3d/src/dev/playtest.test.ts',
  'games/bastion3d/src/dev/horde-watch.test.ts',
  'games/bastion3d/src/ai/horde-industry.test.ts',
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
/** Shorter tests that step the sim for seconds: natively they run 2–3× faster, which outweighs the ≈ 0.8 s more a
 *  native file takes to import. A test of a few hundred ms gains nothing here. Same import limits as LONG. */
const NATIVE = [
  'games/bastion3d/src/ai/ally.test.ts',
  'games/bastion3d/src/ai/army.test.ts',
  'games/bastion3d/src/ai/campaign.test.ts',
  'games/bastion3d/src/ai/city-economy.test.ts',
  'games/bastion3d/src/ai/city-plan.test.ts',
  'games/bastion3d/src/ai/control-time.test.ts',
  'games/bastion3d/src/ai/deputy-city.test.ts',
  'games/bastion3d/src/ai/deputy-replay.test.ts',
  'games/bastion3d/src/ai/horde-economy.test.ts',
  'games/bastion3d/src/ai/horde-muster.test.ts',
  'games/bastion3d/src/ai/horde-mutation.test.ts',
  'games/bastion3d/src/ai/horde-plan.test.ts',
  'games/bastion3d/src/ai/horde-raise.test.ts',
  'games/bastion3d/src/ai/horde-replay.test.ts',
  'games/bastion3d/src/ai/horde-research-replay.test.ts',
  'games/bastion3d/src/ai/horde-tactics-replay.test.ts',
  'games/bastion3d/src/ai/horde.test.ts',
  'games/bastion3d/src/ai/push-last.test.ts',
  'games/bastion3d/src/buildings/armoury.test.ts',
  'games/bastion3d/src/buildings/garrison.test.ts',
  'games/bastion3d/src/buildings/horde-nests-replay.test.ts',
  'games/bastion3d/src/buildings/horde-nests.test.ts',
  'games/bastion3d/src/buildings/research.test.ts',
  'games/bastion3d/src/buildings/sawmill-deplete.test.ts',
  'games/bastion3d/src/fire/building-fire.test.ts',
  'games/bastion3d/src/fire/fire-embers.test.ts',
  'games/bastion3d/src/fire/fire-spread.test.ts',
  'games/bastion3d/src/gear/melee.test.ts',
  'games/bastion3d/src/heroes/hero-skills.test.ts',
  'games/bastion3d/src/heroes/hero.test.ts',
  'games/bastion3d/src/meta/legacy.test.ts',
  'games/bastion3d/src/save/replay-play.test.ts',
  'games/bastion3d/src/save/save.test.ts',
  'games/bastion3d/src/scenario/map-layers.test.ts',
  'games/bastion3d/src/scenario/scenario.test.ts',
  'games/bastion3d/src/sim/custom-rules.test.ts',
  'games/bastion3d/src/sim/interp.test.ts',
  'games/bastion3d/src/sim/sim.test.ts',
  'games/bastion3d/src/trees/tree-regrow.test.ts',
  'games/bastion3d/src/units/unit-orders.test.ts',
  'games/bastion3d/src/weather/lightning-strike.test.ts',
  'games/bastion3d/src/weather/night.test.ts',
  'games/bastion3d/src/weather/wetness.test.ts',
  'games/bastion3d/src/world/map.test.ts',
  'games/bastion3d/src/world/pathing.test.ts',
  'games/bastion3d/src/world/relief-presets.test.ts',
  'games/bastion3d/src/world/slope-speed.test.ts',
  'games/bastion3d/src/world/vision.test.ts',
  'games/bastion3d/src/zombies/bloat.test.ts',
  'games/bastion3d/src/zombies/burn-panic.test.ts',
  'games/bastion3d/src/zombies/camp-refill.test.ts',
  'games/bastion3d/src/zombies/camps.test.ts',
  'games/bastion3d/src/zombies/zombie-burn.test.ts',
];
const missing = [...LONG, ...NATIVE].filter((f) => !existsSync(f));
if (missing.length) throw new Error(`vitest.config.ts LONG / NATIVE list missing files: ${missing.join(', ')}`);
/** Marks of a test that could leak into the next file of a shared process (page globals, mocks, fake clocks) or
 *  that a shared heap disturbs (memory readings): such files keep a process of their own. */
const OWN_MARKS = [
  /vi\.(mock|doMock|stubGlobal|useFakeTimers)|@vitest-environment|setTimeout|memoryUsage/,
  /globalThis|\b(window|document|localStorage|navigator)\./,
];
const needsOwn = (src: string): boolean => OWN_MARKS.some((m) => m.test(src));
const assigned = new Set([...LONG, ...NATIVE, ...SKIP]);
const own = globSync(TESTS)
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => !assigned.has(f) && needsOwn(readFileSync(f, 'utf8')));
/** Model files imported as `?url` give their path unread: Vitest's transform cache would read and hash all 160 MB of
 *  them as text on its main thread. */
const modelUrls: Plugin = {
  name: 'model-urls',
  enforce: 'pre',
  resolveId(id, importer) {
    if (!/^[./].*\.(glb|lod)\?url$/.test(id)) return;
    const file = id.startsWith('/') ? id : path.posix.join(path.posix.dirname(importer ?? ''), id);
    return `\0model:${file.slice(0, -4)}`;
  },
  load: (id) => (id.startsWith('\0model:') ? `export default ${JSON.stringify(id.slice(7))}` : undefined),
};

export default defineConfig({
  plugins: [modelUrls],
  test: {
    // game modules keep module-level state: one fresh worker per file, fresh modules in the shared project
    isolate: true,
    // every core: the static check steps beside Vitest finish within its first seconds
    maxWorkers: availableParallelism(),
    // whole-suite parallel runs on a loaded gate host stretch 1 s sim tests past the 5 s default
    testTimeout: 30_000,
    exclude: SKIP,
    projects: [
      // projects start in name order: the longest files (long) first, so none of them is left running alone at the end
      { extends: true, test: { name: 'long', include: LONG, experimental: { viteModuleRunner: false } } },
      { extends: true, test: { name: 'native', include: NATIVE, experimental: { viteModuleRunner: false } } },
      { extends: true, test: { name: 'own', include: own, setupFiles: PAGE } },
      {
        extends: true,
        test: {
          name: 'shared',
          include: TESTS,
          exclude: [...LONG, ...NATIVE, ...own],
          isolate: false,
          setupFiles: PAGE,
        },
      },
    ],
  },
});
