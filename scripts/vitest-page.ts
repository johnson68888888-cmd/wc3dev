// Vitest setup, run before each test file: fresh modules where files share a process (vitest.config.ts, project
// `shared`), and the two page globals app/env.ts reads at import, which Node lacks.
import { vi } from 'vitest';

// node_modules stay loaded; everything of packages/ and games/ is evaluated again, so no file sees another's state
vi.resetModules();

// tests that need more of the page stub their own
Object.assign(globalThis, {
  location: { hash: '' },
  matchMedia: () => ({ matches: false, addEventListener: () => {} }),
});
