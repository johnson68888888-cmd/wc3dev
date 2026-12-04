// @wc3dev/render: WebGPU renderer start-up and shared TSL helpers (noise, bump, math).
export { bumpNormal } from './bump.ts';
export { createRenderer, hasWebGPU, type RendererOpts } from './gpu.ts';
export { sstep } from './math.ts';
export { fbm, hash22, snoise, voronoiEdge } from './noise.ts';
