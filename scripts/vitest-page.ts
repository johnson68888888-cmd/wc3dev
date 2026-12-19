// Vitest setup: the two page globals app/env.ts reads at import, which Node lacks. Tests that need more stub their own.
Object.assign(globalThis, {
  location: { hash: '' },
  matchMedia: () => ({ matches: false, addEventListener: () => {} }),
});
