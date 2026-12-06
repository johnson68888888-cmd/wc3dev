// View-only tuning (terrain, forest, crowds, effects, camera, presentation, minimap); the sim never reads it.
import type { FieldGrid } from '@wc3dev/procgeo';
import type { NightStageOpts } from '@wc3dev/render';

/** Terrain grid (procgeo heightField), m: fine over the map (bumps of a few cm), coarsening over the hills. */
export const GROUND = { half: 240, inner: 100, step: 2, outerStep: 4 } as const satisfies FieldGrid;
/** Terrain height, m: `bump` × noise(xz × `bumpK`) everywhere; hills of `base` ± `amp` × noise(xz × `hillK`) rise
 *  between `from` and `full` m out (square distance). */
export const HILLS = { bump: 0.06, bumpK: 0.4, from: 100, full: 170, hillK: 0.02, amp: 14, base: 7 } as const;
/** Ground shading: territory tint (× `tint` + `lift`) and border line colour; impact crack glow colour. */
export const GROUND_LOOK = {
  tint: [0.75, 1, 1.45],
  lift: [0, 0.012, 0.03],
  line: [0.25, 0.6, 1.4],
  crack: [4, 1.3, 0.25],
} as const;

export const FOREST = {
  /** Cell edge, m: each cell is culled on its own in the main and shadow passes. */
  cell: 40,
  /** Cell edge for the coarse shadow-only casters (the shadow box is up to 160 m wide), m. */
  shadowCell: 40,
  /** The same for the sparse dead trees (a few per cell would cost a shadow draw call each), m. */
  deadShadowCell: 60,
  /** Cell edge for the distant ring outside the map (always coarse and unshadowed), m. */
  ringCell: 60,
  /** Eye distance (to the cell's bounds), m, beyond which trees use the coarse LOD. */
  farAt: 45,
  /** Distant ring outside the map: tree count and radius band, m, stretched × ringStretch (corners fill), trees
   *  kept ringMargin m past the map edge, scale ringScale + [0, ringScaleRange). */
  ringTries: 2600,
  ringMin: 100,
  ringSpan: 70,
  ringStretch: 1.15,
  ringMargin: 3,
  ringScale: 0.8,
  ringScaleRange: 0.7,
} as const satisfies Record<string, number>;

/** Wind sway: x offset sin(t × rateX + x × xByX + z × xByZ) × ampX, z offset cos(t × rateZ + x × zByX) × ampZ, m per
 *  unit of height factor; trees sway above `from` m. */
export interface WindLook {
  readonly rateX: number;
  readonly rateZ: number;
  readonly xByX: number;
  readonly xByZ: number;
  readonly zByX: number;
  readonly ampX: number;
  readonly ampZ: number;
}
export const WIND = {
  tree: { rateX: 1.1, rateZ: 0.9, xByX: 0.21, xByZ: 0.17, zByX: 0.13, ampX: 0.025, ampZ: 0.018 },
  treeFrom: 1,
  grass: { rateX: 1.7, rateZ: 1.3, xByX: 0.3, xByZ: 0.2, zByX: 0.2, ampX: 0.09, ampZ: 0.06 },
} as const satisfies { tree: WindLook; treeFrom: number; grass: WindLook };

/** Splat map layout, m. `n` roads leave the camp at `angle` + k × 90° (rad), winding ± `wobble` m with spatial
 *  frequency `wobbleK`; half-width `width` (± `widthNoise`) with an `edge` m soft border; they start `from` m out and
 *  fade between `fadeTo` and `end`. Cobbles: the plaza within `plaza` m (`plazaEdge` soft, ± `plazaNoise`), and the
 *  roads up to `cobbleTo` m (soft from `cobbleFrom`, ± `cobbleNoise`). */
export const ROADS = {
  n: 4,
  angle: 1.385,
  wobble: 3,
  wobbleK: 0.055,
  width: 1,
  widthNoise: 0.4,
  edge: 1.4,
  from: 4,
  fadeTo: 80,
  end: 98,
  plaza: 5,
  plazaEdge: 2,
  plazaNoise: 1.5,
  cobbleFrom: 9,
  cobbleTo: 20,
  cobbleNoise: 4,
} as const satisfies Record<string, number>;

/** Crowd LOD, m from the eye (× the detail level's lod): detailed, shadow-casting zombies within `zombieNear`, the
 *  coarsest geometry beyond `zombieFar`. */
export const CROWD_LOD = { zombieNear: 34, zombieFar: 70 } as const;
/** Zombie drawing, per type (walker, runner, fat). Crowd capacity of the near and far LODs (far walkers: every
 * zombie); distance to the camera weighs its height by `camY`. Drawn when within `seen` m of the view; a blob shadow
 * of `blob` × body radius; a fat corpse sinks `sink` m/s after `sinkAfter` s (losing its shadow). The health bar
 * shows `barT` s after a hit, `barY` m up (× scale), `barW` m wide. */
export const ZOMBIE_VIEW = {
  near: [1000, 800, 400],
  far: [2000, 800],
  camY: 0.25,
  seen: 2.5,
  blob: 1.5,
  sinkAfter: 2.4,
  sink: 0.3,
  barT: 4,
  barY: [2, 2, 2.3],
  barW: [0.7, 0.7, 1.1],
} as const;
/** Soldier drawing: crowd capacity per kind, blob shadow radius, health bar height / width, the selection ring
 * (inner / outer radius, colour, opacity, y), and the move-order marker (radii, colour, y; it grows by `grow` × its
 * size and fades over 1 / rate s). */
export const UNIT_VIEW = {
  crowd: 400,
  seen: 2,
  blob: 0.5,
  barY: 2.05,
  barW: 0.8,
  ring: { max: 400, inner: 0.42, outer: 0.52, color: [0.5, 2.0, 0.45], opacity: 0.85, y: 0.06 },
  marker: { inner: 0.55, outer: 0.75, color: [0.6, 2.2, 0.5], y: 0.08, rate: 1.6, grow: 0.6 },
} as const;
/** Boss model segment detail (`BruteRig` detail): seen from RTS distance, a quarter of the boss viewer's triangles. */
export const BOSS_DETAIL = 0.5;

/** Adaptive detail levels (packages/render autoQuality), full detail first: shadow map edge, px; forest and crowd
 *  LOD distance factor; share of the grass tufts drawn. The governor interleaves them with render-scale steps. */
export const DETAIL = [
  { shadowMap: 4096, lod: 1, grass: 1 },
  { shadowMap: 2048, lod: 0.75, grass: 0.75 },
  { shadowMap: 1024, lod: 0.5, grass: 0.5 },
] as const satisfies readonly { shadowMap: number; lod: number; grass: number }[];

/** Night stage (packages/render nightStage): colours are linear RGB; the shadow box grows with zoom (camera.ts). */
export const STAGE = {
  exposure: 1.25,
  fog: { color: [0.03, 0.04, 0.055], density: 0.0068 },
  envIntensity: 0.14,
  hemi: { sky: [0.34, 0.42, 0.6], ground: [0.08, 0.06, 0.04], intensity: 1.45 },
  camera: { fov: 40, near: 0.5, far: 900 },
  moon: { dir: [-0.45, 0.62, -0.62], color: [0.66, 0.76, 1.0], intensity: 3.0, dist: 110 },
  shadow: { map: 4096, half: 40, far: 220, bias: -0.0004, normalBias: 0.04 },
  key: { color: [1.0, 0.62, 0.38], intensity: 0.45, offset: [30, 25, 40] },
} as const satisfies NightStageOpts;

/** Decorative rocks: up to `max` from `tries` spots more than `edge` m inside the map, none within `campR` m of the
 * camp or on road weight above `road`; size minSize + 0..sizeRange (squared odds), sunk by `sink` × size. */
export const ROCKS = {
  max: 320,
  tries: 3000,
  edge: 3,
  campR: 12,
  road: 0.3,
  minSize: 0.12,
  sizeRange: 0.9,
  sink: 0.3,
} as const satisfies Record<string, number>;
/** Unit overlays. Health bars: `h` m tall with a `border` m black edge, red (`low`) to green (`high`) between those
 * fill fractions over a dark `empty` remainder. Blob shadows: solid to `core` of the radius, then fading. */
export const OVERLAYS = {
  bar: {
    max: 400,
    h: 0.16,
    border: 0.03,
    low: [0.9, 0.15, 0.05],
    high: [0.25, 0.85, 0.2],
    lowAt: 0.25,
    highAt: 0.6,
    empty: [0.06, 0.03, 0.03],
    alpha: 0.92,
  },
  blob: { max: 5000, y: 0.04, core: 0.15, dark: 0.55 },
} as const;
/** Building flames: a fixed pool of flickering point lights goes to the lit flames nearest the camera (a constant
 *  light count, so lit shaders never recompile when a tower is built or a building catches fire). */
export const FLAMES = {
  /** Flames drawn at most (torches, braziers, burning buildings). */
  max: 256,
  /** Billboard quad width and height, m. */
  w: 0.6,
  h: 1,
  /** Base sinks this far into its anchor per unit of size, m. */
  sink: 0.05,
  lights: 4,
  color: 0xff7a2e,
  /** Light intensity and range per unit of flame size, `lightY` above it, dimmed by up to 2 × `flicker` (noise, Hz). */
  intensity: 18,
  range: 16,
  lightY: 0.55,
  flicker: 0.2,
  flickerHz: 7,
} as const satisfies Record<string, number>;
/** Damaged buildings (hp fraction): smoke below `smoke`, catch fire below `ignite`, the fire goes out above `douse`. */
export const DAMAGE_FX = { smoke: 0.6, ignite: 0.3, douse: 0.45 } as const satisfies Record<string, number>;
/** Building view feel; rates are per second. */
export const BUILDING_FX = {
  /** a site stands sunk by sink × height × (1 - progress), raising dust */
  sink: 0.85,
  siteDust: { rate: 6, spd: 0.6, size: 0.6 },
  /** repair sparks within ± area / 2 of the width, between yMin and yMin + yRange × height; walls at wallY m */
  repairSparks: { rate: 5, wallRate: 1.5, n: 3, spd: 2.5, area: 0.8, yMin: 0.3, yRange: 0.5, wallY: 1.4 },
  /** ballista turret: pivot height, aim catch-up rate, recoil depth (m) that recovers at recoilBack per s */
  turret: { y: 1.1, aim: 6, recoil: 0.05, recoilBack: 3 },
  /** a fire sits within ± area / 2 of the width at y × height, scale size + perW × width */
  fire: { area: 0.4, y: 0.45, size: 0.9, perW: 0.15 },
  /** the hp bar shows for hitT s after a hit (always while building, repairing or selected), y m above the roof,
   * size + perW × width long, at most max */
  bar: { hitT: 5, y: 0.6, size: 0.8, perW: 0.45, max: 3 },
} as const;
/** RTS camera: zoom (distance) range and pitch over it, pan bounds, speeds, menu orbit, start pose. */
export const CAMERA = {
  /** distance to the look-at point, m; pitch eases from near to far across [zoomNear, zoomFar] */
  minDist: 14,
  maxDist: 110,
  pitchNear: 0.72,
  pitchFar: 1.08,
  zoomNear: 14,
  zoomFar: 100,
  /** look-at point stays within ±bound m */
  bound: 96,
  /** pan speed per m of distance, 1/s; key rotation rad/s; drag rotation rad per px; wheel zoom per 100 delta */
  pan: 1.1,
  rotKeys: 1.6,
  rotDrag: 0.006,
  wheel: 1.12,
  /** distance / yaw easing rate, 1/s; menu orbit rad/s; edge pan margin px */
  ease: 10,
  orbit: 0.05,
  edge: 6,
  /** look-at height, m */
  lookY: 0.5,
  /** menu pose and the pose a new game starts from */
  menuDist: 46,
  menuZ: 6,
  startDist: 42,
  startYaw: 0.55,
  startX: 0,
  startZ: 5,
} as const satisfies Record<string, number>;
/** Moon shadow box half-size = clamp(distance × `perDist`, `min`, `max`) m; resized when off by more than `step` m. */
export const SHADOW_BOX = { perDist: 0.95, min: 22, max: 80, step: 2 } as const;
/** Camera shake (core createShake): decay 1/s, noise speed 1/s, offset m per unit amplitude. */
export const SHAKE = { decay: 5, freq: 20, scale: 0.6 } as const;
/** Without a first frame by then, the error overlay asks to reload, ms. */
export const LOAD_TIMEOUT_MS = 25_000;
/** Event presentation: the end screen opens `endWonMs` / `endLostMs` after the last event; at most one
 * soldier-rose message per `riseMsgGap` s; at most `wallDust` wall-upgrade puffs per event batch. */
export const PRESENT = { endWonMs: 1500, endLostMs: 2500, riseMsgGap: 6, wallDust: 40 } as const;
/** Minimap: redrawn every `redraw` s; terrain RGB per cell; marker colours and sizes in minimap pixels; the camera
 * view outline clamps to ± `viewClamp` m. */
export const MINIMAP = {
  redraw: 0.25,
  tree: [16, 40, 22],
  open: [34, 30, 24],
  territory: 'rgba(255,170,80,0.10)',
  woodWall: '#8a6a44',
  stoneWall: '#a9a6a0',
  cc: '#ffb347',
  building: '#e6dcc6',
  buildingMin: 1.5,
  zombie: '#ff4a3a',
  dormant: 'rgba(160,40,30,0.8)',
  zombieSize: 1.6,
  boss: '#ff2a10',
  bossSize: 5,
  soldier: '#7dff6a',
  soldierSize: 2.4,
  view: 'rgba(255,255,255,0.7)',
  viewClamp: 150,
} as const;
