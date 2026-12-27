// @wc3dev/render: WebGPU renderer start-up and shared TSL pieces (noise, materials, sky, particles, post).

export { blankMaps, whiteCopies } from './blank-maps.ts';
export { type CellLevel, type CellOpts, type CellPart, type Eye, InstanceCells, SHADOW_LAYER } from './cells.ts';
export { hideInstance, showInstance } from './cells-hide.ts';
export { compileAhead, compileLate, LATE, markLate, warmLate } from './compile-ahead.ts';
export { buildKernel, type ComputeKernel, computeArray, computeView } from './compute-kernel.ts';
export { crackGlow, Impacts, impactCracks } from './cracks.ts';
export { type CutSide, cutModel } from './cut-model.ts';
export { EMBERS, SPARKS } from './data/fire.ts';
export { DUST_RING, HOT_RING } from './data/rings.ts';
export { Debris } from './debris.ts';
export { Flames } from './flames.ts';
export { FlashLights, type FlashPool } from './flash-lights.ts';
export { floatAttribute, worldGeometry } from './float-attribute.ts';
export { type FrameOpts, runFrames } from './frames.ts';
export { type FxIn, FxInstances, type FxShape, type FxShot } from './fx-instances.ts';
export { fxRandom } from './fx-random.ts';
export { type GlowFn, glowFamily, type SpellFn, spellFamily } from './glow-family.ts';
export { lightMap, MODEL_SOURCE, type ModelLoader, modelLoader } from './gltf.ts';
export { fitWindow, type RendererOpts, rendererOrStop } from './gpu.ts';
export { HeightCull } from './height-cull.ts';
export { computeDevice } from './indexed-commands.ts';
export { type DrawSample, IndirectDraws } from './indirect.ts';
export { aimMatrix, InstanceRows, setInstance, showInstances, uploadFirst, uploadItem, yawMatrix } from './instance.ts';
export { casterFrustum, opaque, sstep, uRgb } from './math.ts';
export { ModelInstances, type ModelInstancesOpts, type ModelPart, type ModelSlot } from './model-instances.ts';
export { fbm, snoise, voronoiEdge } from './noise.ts';
export { sharePalettes } from './palettes.ts';
export { PartBatch, partSignal } from './part-batch.ts';
export {
  type BurstShape,
  burst,
  emit,
  type JetShape,
  jet,
  type Motion,
  type Points,
  type Relief,
  type WindVel,
} from './particles.ts';
export { perMaterial, shareGraph } from './per-material.ts';
export { type GroundPick, groundPicker } from './pick.ts';
export { type PointPools, type PoolDef, pointPools } from './pools.ts';
export { type GradedPost, type GradeOpts, gradedPipeline, type PostFlags } from './post.ts';
export {
  type AutoQualityOptions,
  autoQuality,
  type PixelRatioTarget,
  type Quality,
  type QualityOptions,
  type Step,
} from './quality.ts';
export { release } from './release.ts';
export { type RibbonColor, type RibbonInk, RibbonStream } from './ribbon-stream.ts';
export { type RingLook, ShockRings } from './shock-rings.ts';
export type { NightSkyOpts } from './sky.ts';
export { type NightStage, type NightStageOpts, nightStage } from './stage.ts';
export {
  type Baked,
  bakeLayers,
  bakeMaterial,
  bakePass,
  bakeQueued,
  bakeTarget,
  bakeTexture,
  type Pattern,
  type Texel,
} from './texture-bake.ts';
export { tileFbm, tileHash, tileNoise, tileVoronoi, varyByCell } from './tile-noise.ts';
export { gpuIdle, warmUp } from './warm.ts';
export { type Fall, type FallLook, weatherFall } from './weather.ts';
