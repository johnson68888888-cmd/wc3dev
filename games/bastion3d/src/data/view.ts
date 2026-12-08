// View-only tuning (crowds, overlays, effects, camera, placement, minimap); the sim never reads it.
import type { NightStageOpts } from '@wc3dev/render';

/** Crowd LOD, m from the eye (× the detail level's lod): detailed, shadow-casting zombies within `zombieNear`, the
 *  distant geometry beyond `zombieFar`, the minimal silhouette beyond `zombieFarthest`. */
export const CROWD_LOD = { zombieNear: 34, zombieFar: 50, zombieFarthest: 80 } as const;
/** Light on the unlit farthest zombies: ambient = (hemisphere side-on + moon × `moon`) × `diffuse` (≈ 1/π, the Lambert
 *  albedo factor); a flat stand-in for what the lit LODs get from the lights. */
export const FAR_LIGHT = { moon: 0.5, diffuse: 0.16 } as const;
/** Zombie drawing, per type (walker, runner, fat). Crowd capacity of the near and far LODs (far walkers: every
 * zombie); distance to the camera weighs its height by `camY`. Drawn when within `seen` m of the view; a blob shadow
 * of `blob` × body radius (gone once the corpse sinks). The health bar shows `barT` s after a hit, `barY` m up
 * (× scale), `barW` m wide. */
export const ZOMBIE_VIEW = {
  near: [1000, 800, 400],
  far: [2000, 800],
  camY: 0.25,
  seen: 2.5,
  blob: 1.5,
  barT: 4,
  barY: [2, 2, 2.3],
  barW: [0.7, 0.7, 1.1],
  /** a hit zombie glows `flash` (emissive, bloom) fading out over `flashT` s */
  flash: [0.24, 0.17, 0.11],
  flashT: 0.16,
} as const;
/** Corpses start sinking `after` s into the death animation: crowd figures (GPU pose) at `crowd` m/s, fat zombies at
 *  `fat` m/s. The sim removes them later (ZOMBIE.corpseT). */
export const CORPSE_SINK = { after: 2.4, crowd: 0.6, fat: 0.3 } as const;
/** Soldier crowd surface look (soldier-mat.ts): roughness per class, plate metalness, bump, glow and moonlit rim. */
export const SOLDIER_LOOK = {
  rough: { cloth: 0.9, metal: 0.32, leather: 0.6, skin: 0.62 },
  metal: 0.66,
  bump: 0.003,
  glow: [2.0, 1.15, 0.3],
  rim: [0.14, 0.11, 0.07],
} as const;

/** Soldier drawing: crowd capacity per kind, blob shadow radius, health bar height / width, the selection ring
 * (inner / outer radius, colour, opacity, y; a selected building's is `ringPerW` × width + `ringPad` m), and the
 * move-order marker (radii, colour, y; it grows by `grow` × its size and fades over 1 / rate s). The shot pose
 * cycles every `shotPose` s; it holds at `shotHold` s after a shot, before it would loop. */
export const UNIT_VIEW = {
  crowd: 400,
  seen: 2,
  blob: 0.5,
  barY: 2.05,
  barW: 0.8,
  shotPose: 0.9,
  shotHold: 0.85,
  ringPerW: 0.95,
  ringPad: 0.4,
  ring: { max: 400, inner: 0.42, outer: 0.52, color: [0.5, 2.0, 0.45], opacity: 0.85, y: 0.06 },
  /** ring under a selected zombie: red, its radius per m of body radius */
  enemyRing: { color: [2.2, 0.35, 0.25], perRad: 2.6 },
  /** order marker: a ring of radius `size` m closing to `end` × size over `life` s; move / attack colours */
  marker: { size: 1.1, end: 0.3, life: 0.6, y: 0.08, move: [0.5, 2.2, 0.45], attack: [2.4, 0.45, 0.3] },
  /** Shift-queued waypoints of selected soldiers: a line of at most `max` segments, `y` m over the ground */
  queueLine: { max: 512, y: 0.12, color: [0.45, 1.6, 0.4], opacity: 0.55 },
  /** rally flag + dashed line of selected training buildings: flags at most `max`, pole `h` m, pennant `w` m wide,
   *  dashes `dash` m long every `dash + gap` m, `y` m over the ground */
  rally: { max: 32, h: 1.5, w: 0.7, dash: 0.6, gap: 0.5, y: 0.12, segs: 1024, color: [0.5, 2.2, 0.45], opacity: 0.7 },
} as const;
/** Hero drawing (守夜人, 铸铁守卫): per cast, the shot leaves `release` s into the pose (its effects wait for it) and the
 * pose ends after `dur` s. Glow of runes, lantern and bolt: `idle` at rest, `peak` at a release, fading `fade`/s. */
export const HERO_VIEW = {
  cast: {
    pierce: { release: 0.22, dur: 0.95 },
    flare: { release: 0.2, dur: 0.9 },
    dawn: { release: 0.32, dur: 1.4 },
    stomp: { release: 0.42, dur: 1.05 },
    bulwark: { release: 0.25, dur: 0.9 },
    unbowed: { release: 0.35, dur: 1.3 },
  },
  glow: { idle: 0.35, peak: 3, fade: 2.5 },
} as const;
/** Boss model segment detail (`BruteRig` detail): seen from RTS distance, a quarter of the boss viewer's triangles. */
export const BOSS_DETAIL = 0.5;

/** Adaptive detail levels (packages/render autoQuality), full detail first: shadow map edge, px; forest and crowd
 *  LOD distance factor; share of the grass tufts drawn; post effects on (half-res GTAO, bloom). The governor
 *  interleaves them with render-scale steps. */
export const DETAIL = [
  { shadowMap: 4096, lod: 1, grass: 1, ao: true, bloom: true },
  { shadowMap: 2048, lod: 0.75, grass: 0.75, ao: false, bloom: true },
  { shadowMap: 1024, lod: 0.5, grass: 0.5, ao: false, bloom: false },
] as const satisfies readonly { shadowMap: number; lod: number; grass: number; ao: boolean; bloom: boolean }[];

/** Night stage (packages/render nightStage): colours are linear RGB; the shadow box grows with zoom (camera.ts). */
export const STAGE = {
  exposure: 1.25,
  fog: {
    color: [0.03, 0.04, 0.055],
    density: 0.0068,
    falloff: 0.03,
    moonTint: [0.12, 0.17, 0.26],
    moonAmount: 0.6,
    moonPower: 6,
  },
  envIntensity: 1,
  hemi: { sky: [0.34, 0.42, 0.6], ground: [0.08, 0.06, 0.04], intensity: 1.45 },
  camera: { fov: 40, near: 0.5, far: 900 },
  moon: { dir: [-0.45, 0.62, -0.62], color: [0.66, 0.76, 1.0], intensity: 3.0, dist: 110 },
  shadow: { map: 4096, half: 40, far: 220, bias: -0.0004, normalBias: 0.04 },
  key: { color: [1.0, 0.62, 0.38], intensity: 0.45, offset: [30, 25, 40] },
} as const satisfies NightStageOpts;

/** Unit overlays. Health bars: `h` m tall with a `border` m black edge, low to high colour (data/palette.ts) between
 * those
 * fill fractions over a dark `empty` remainder. Blob shadows: solid to `core` of the radius, then fading. */
export const OVERLAYS = {
  bar: {
    /** room for 总是显示 (every unit on screen) */
    max: 1500,
    h: 0.16,
    border: 0.03,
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
/** Ground light pools (light-pool.ts), one per lit flame (FLAMES.max): radius `radius` m per unit of flame size,
 *  strength the size (at most `maxR` / `maxStrength`), `y` m up; dark by day, × `night` at full night (night-view). */
export const LIGHT_POOL = {
  radius: 20,
  maxR: 18,
  maxStrength: 1.3,
  y: 0.06,
  night: 0.35,
} as const satisfies Record<string, number>;
/** Damaged buildings (hp fraction): smoke below `smoke`, fire below BLD_RULES.ignite, out again above `douse`. */
export const DAMAGE_FX = { smoke: 0.6, douse: 0.45 } as const satisfies Record<string, number>;
/** Building view feel; rates are per second. */
export const BUILDING_FX = {
  /** a site: the model shows below a cut rising to top × height with progress, a green shell (rgb; brightness base
   *  + rim × fresnel + scan × scan lines of freq per m moving speed m/s; alpha × brightness) above it, and an
   *  additive edge slab (edgeW × width, edgeH m) at the cut; dust rises meanwhile */
  site: {
    top: 1.3,
    rgb: [0.35, 1.4, 0.5],
    base: 0.35,
    rim: 0.9,
    scan: 0.35,
    scanFreq: 7,
    scanSpeed: 1.5,
    alpha: 0.55,
    edge: 0.1,
    edgeW: 1.04,
    edgeH: 0.04,
  },
  siteDust: { rate: 6, spd: 0.6, size: 0.6 },
  /** repair sparks within ± area / 2 of the width, between yMin and yMin + yRange × height; walls at wallY m */
  repairSparks: { rate: 5, wallRate: 1.5, n: 3, spd: 2.5, area: 0.8, yMin: 0.3, yRange: 0.5, wallY: 1.4 },
  /** ballista turret: pivot height, aim catch-up rate, recoil depth (m) that recovers at recoilBack per s; aim
   *  error (rad) below which a turret counts as settled and its view stops updating */
  turret: { y: 1.1, aim: 6, recoil: 0.05, recoilBack: 3, still: 1e-3 },
  /** a fire sits within ± area / 2 of the width at y × height, scale size + perW × width */
  fire: { area: 0.4, y: 0.45, size: 0.9, perW: 0.15 },
  /** the hp bar shows for hitT s after a hit (always while building, repairing or selected), y m above the roof,
   * size + perW × width long, at most max */
  bar: { hitT: 5, y: 0.6, size: 0.8, perW: 0.45, max: 3 },
} as const;
/** Manual save slots 1..SAVE_SLOTS; slot 0 is the quick save / autosave (K, L, page hidden). */
export const SAVE_SLOTS = 6;
/** World sounds (sound-at.ts): heard up to `range` m from the camera's look-at point, quieter with distance. */
export const SOUND_SPATIAL = { range: 80 } as const;
/** RTS camera: zoom (distance) range and pitch over it, speeds, menu orbit, start pose (pans within the map). */
export const CAMERA = {
  /** distance to the look-at point, m; pitch eases from near to far across [zoomNear, zoomFar] */
  minDist: 14,
  maxDist: 110,
  pitchNear: 0.72,
  pitchFar: 1.08,
  zoomNear: 14,
  zoomFar: 100,
  /** pan speed per m of distance, 1/s; key rotation rad/s; drag rotation rad per px; wheel zoom per 100 delta */
  pan: 1.1,
  rotKeys: 1.6,
  rotDrag: 0.006,
  wheel: 1.12,
  /** distance / yaw easing rate, 1/s; menu orbit rad/s; edge pan margin px */
  ease: 10,
  orbit: 0.05,
  edge: 6,
  /** follow mode (Shift+focus key, or the focus key twice): look-at easing rate toward the selection, 1/s */
  followEase: 4,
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
/** HUD: live parts re-render every `refreshS` s; the minimap canvas is `miniPx` square; at most `toastMax` toasts,
 *  each shown `toastTtlMs[severity]` then fading for `toastFadeMs`, the deny sound of one refusal reason not
 *  repeating within `errSoundMs`, and the last `msgLogMax` kept in the message log; tooltips sit `tipGap` px from
 *  their element and the screen edges or `tipCursor` px from the pointer, show after hovering `tipDelayMs` (at
 *  once within `tipWarmMs` of the last one hiding) or a touch held `tipHoldMs`; a group key pressed twice within
 *  `groupJumpMs` moves the camera to the group.
 *  `miniPx` must agree with the stylesheet (hud/layout.test.ts). */
export const HUD = {
  refreshS: 0.15,
  miniPx: 176,
  toastMax: 3,
  msgLogMax: 50,
  toastTtlMs: { info: 3500, good: 3500, warn: 4500, bad: 6000 },
  toastFadeMs: 700,
  errSoundMs: 600,
  tipGap: 8,
  tipCursor: 18,
  tipDelayMs: 300,
  tipWarmMs: 400,
  tipHoldMs: 450,
  groupJumpMs: 400,
} as const;
/** Floating combat text: at most `max` labels at once (the oldest is reused), each rising `rise` m/s for `life` s
 *  (`critLife` for a crit), starting `y` m above the hit; only hits within `seenR` m of the view show. Successive
 *  labels shift sideways in `fan` steps of `fanPx` px, so hits on one spot don't stack. */
export const FLOAT_TEXT = {
  max: 48,
  rise: 1.4,
  life: 0.8,
  critLife: 1.2,
  y: 0.4,
  seenR: 2,
  fan: 5,
  fanPx: 10,
  /** style writes are skipped while the position stays in the same `posStepPx` cell and the opacity in the same
   *  1/`opacitySteps` step */
  posStepPx: 1,
  opacitySteps: 10,
} as const;
/** Lobby: the preview is laid out once the settings rest for `previewWait` ms; the camp dot is `campDot` × the
 *  preview's width on each side of the centre. */
export const LOBBY = { previewWait: 120, campDot: 0.02 } as const;
/** Without a first frame by then, the error overlay asks to reload, ms. */
export const LOAD_TIMEOUT_MS = 25_000;
/** Building placement: the range ring (a band from `inner` × radius to the radius, colour, opacity, y m), on touch
 *  the preview's start height as a fraction of the screen, the thump volume when something was built, how near
 *  (px) a click must land to pick a soldier, the territory overlay's fade rate (1/s) while placing, and the longest
 *  dragged row of non-wall buildings. */
export const PLACE_VIEW = {
  range: { inner: 0.985, color: [1.6, 0.9, 0.3], opacity: 0.7, y: 0.07 },
  /** glow gain applied to the palette's placeOk / placeBad colours (additive overlay is brighter than 1) */
  okGain: 1.5,
  badGain: 1.8,
  touchY: 0.45,
  thump: 0.2,
  pickPx: 26,
  /** a zombie is picked around this share of its hit height (its chest) */
  zombiePickY: 0.6,
  terrFade: 8,
  rowMax: 20,
} as const;
/** Minimap: redrawn every `redraw` s; terrain RGB per cell (open ground × (1 + `perLevel` × level); snow*: the
 *  snow biome); marker colours and sizes in minimap pixels; the camera view outline clamps to ± `viewClamp` m. */
export const MINIMAP = {
  redraw: 0.25,
  tree: [16, 40, 22],
  open: [34, 30, 24],
  water: [22, 44, 62],
  cliff: [62, 58, 52],
  snowOpen: [120, 124, 134],
  snowTree: [36, 54, 48],
  perLevel: 0.35,
  territory: 'rgba(255,170,80,0.10)',
  woodWall: '#8a6a44',
  stoneWall: '#a9a6a0',
  cc: '#ffb347',
  building: '#e6dcc6',
  buildingMin: 1.5,
  zombieSize: 1.6,
  bossSize: 5,
  /** neutral camps (rings, px radius) and items on the ground */
  camp: '#ffd27a',
  campR: 4,
  loot: '#7fe7ff',
  lootSize: 2.6,
  soldierSize: 2.4,
  /** under-attack ping: largest ring radius, px (colours: data/palette.ts) */
  alertR: 9,
  /** player ping ring colour */
  ping: '#5ee0ff',
  view: 'rgba(255,255,255,0.7)',
  viewClamp: 150,
  /** fog of war: never-seen ground, and explored ground out of sight */
  fogDark: '#030405',
  fogDim: 'rgba(0,0,0,0.5)',
} as const;
/** Gear on the ground (loot-view.ts): up to `max` shown; light pillar radius and pulse (per s, ± share of its
 *  brightness); the gem floats `gemY` m up, bobs ± `bob` m, turns `spin` rad/s and is `gem` m across; picked within
 *  `pickPx` of its gem on screen, the hovered gem is drawn `hoverScale` × bigger; Alt name labels float `labelY` m
 *  up. */
export const LOOT_VIEW = {
  max: 64,
  beamR: 0.16,
  pulse: 2.4,
  pulseAmt: 0.25,
  beamAlpha: 0.55,
  gem: 0.32,
  gemY: 0.45,
  bob: 0.08,
  spin: 1.6,
  pickPx: 22,
  hoverScale: 1.8,
  labelY: 1.1,
} as const;

/** Replay playback: the bar's speeds, a keyframe (a whole-sim snapshot) every `keyEvery` steps so a seek re-simulates
 *  at most that many, and the ms per frame a seek may spend re-simulating. */
export const REPLAY = { speeds: [0.5, 1, 2, 4, 8], keyEvery: 1200, seekMs: 20 } as const;
