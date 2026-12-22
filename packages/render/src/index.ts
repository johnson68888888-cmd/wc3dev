// @wc3dev/render: WebGPU renderer start-up and shared TSL pieces (noise, materials, sky, particles, post).
export { bumpNormal, normalVariance } from './bump.ts';
export { type CellLevel, type CellOpts, type CellPart, type Eye, InstanceCells, SHADOW_LAYER } from './cells.ts';
export { hideInstance, showInstance } from './cells-hide.ts';
export { compileAhead, compileLate, markLate } from './compile-ahead.ts';
export { crackGlow, Impacts, impactCracks } from './cracks.ts';
export { type CutSide, cutModel } from './cut-model.ts';
export { EMBERS, SPARKS } from './data/fire.ts';
export { DUST_RING, HOT_RING } from './data/rings.ts';
export { Debris } from './debris.ts';
export { imageTexture, loadImage, triplanar } from './detail-map.ts';
export { Flames } from './flames.ts';
export { FlashLights, type FlashPool } from './flash-lights.ts';
export { floatAttribute, worldGeometry } from './float-attribute.ts';
export { type FrameOpts, runFrames } from './frames.ts';
export { type FxIn, FxInstances, type FxShape, type FxShot } from './fx-instances.ts';
export { type GlowFn, glowFamily, type SpellFn, spellFamily } from './glow-family.ts';
export { type ModelLoader, modelLoader } from './gltf.ts';
export { fitWindow, type RendererOpts, rendererOrStop } from './gpu.ts';
export { aimMatrix, setInstance, showInstances, uploadFirst, uploadItem, yawMatrix } from './instance.ts';
export { casterFrustum, opaque, sstep, uRgb } from './math.ts';
export { ModelInstances, type ModelInstancesOpts, type ModelPart, type ModelSlot } from './model-instances.ts';
export { fbm, snoise, voronoiEdge } from './noise.ts';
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
export { type RingLook, ShockRings } from './shock-rings.ts';
export { skipHiddenMatrices } from './shown-matrices.ts';
export type { NightSkyOpts } from './sky.ts';
export { type NightStage, type NightStageOpts, nightStage } from './stage.ts';
export { type SurfKind, type SurfOpts, type SurfUniforms, surfMat } from './surf-mat.ts';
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
