// Page-level flags from the URL hash and media queries.
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** `#webgl`: run the WebGPU renderer on its WebGL 2 backend (cloud test browsers have no adapter). */
export const ALLOW_WEBGL = location.hash.includes('webgl');
