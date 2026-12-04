// Type-checks every game's sim against worker-only libs (no DOM), so sim code can run in a Worker.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';

const configs = readdirSync('games')
  .map((g) => `games/${g}/tsconfig.sim.json`)
  .filter((p) => existsSync(p));
let failed = false;
for (const p of configs) {
  try {
    execFileSync('npx', ['tsc', '-p', p], { stdio: 'inherit' });
  } catch {
    failed = true;
  }
}
if (failed) process.exit(1);
