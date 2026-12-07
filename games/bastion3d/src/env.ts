// Page-level flags from the URL hash and media queries (test modes, reduced motion).
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const TEST = location.hash.startsWith('#test');
/** `#test-quick` skips the performance checks (slow software GL). */
export const TEST_QUICK = location.hash === '#test-quick';
/** `#nodraw` (and `#test-quick`): frames run logic, camera and HUD but skip GPU drawing; e2e tests on software GL. */
export const NO_DRAW = TEST_QUICK || location.hash === '#nodraw';
/** `#units` opens a close-up animated showcase of the hero (守夜人), ranger and sniper. */
export const SHOWCASE = location.hash.includes('units');
/** Test modes (and `#webgl`) may run the WebGPU renderer on its WebGL 2 backend: cloud browsers have no adapter. */
export const ALLOW_WEBGL = TEST || NO_DRAW || location.hash.includes('webgl');
