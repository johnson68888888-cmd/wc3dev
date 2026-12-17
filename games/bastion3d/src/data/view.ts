// View-only tuning (crowds, overlays, effects, camera, placement, minimap); the sim never reads it.
import type { NightStageOpts } from '@wc3dev/render';
import { BUILDING_STUDY } from './building-study.ts';

/** Crowd LOD, m from the eye (× the detail level's lod): detailed, shadow-casting zombies within `zombieNear`, the
 *  distant geometry beyond `zombieFar`, the minimal silhouette beyond `zombieFarthest`. */
export const CROWD_LOD = { zombieNear: 34, zombieFar: 50, zombieFarthest: 80 } as const;
/** Light on the unlit farthest zombies: ambient = (hemisphere side-on + moon × `moon`) × `diffuse` (≈ 1/π, the Lambert
 *  albedo factor); a flat stand-in for what the lit LODs get from the lights. */
export const FAR_LIGHT = { moon: 0.5, diffuse: 0.16 } as const;
/** Neutral landmarks: initial instance capacity per variant, culling radius (m), and the flame on the camps of `tier`
 *  while guards live (offset in m, size `s`). */
export const CAMP_LOOK = { capacity: 16, radius: 4, flame: { tier: 0, y: 0.3, z: 0.8, s: 1.9 } } as const;

/** Zombie drawing, per type (walker, runner, fat). Crowd capacity of the near and far LODs (far walkers: every
 * zombie); distance to the camera weighs its height by `camY`. Drawn when within `seen` m of the view; a blob shadow
 * of `blob` × body radius (gone once the corpse sinks). The health bar shows `barT` s after a hit, `barY` m up
 * (× scale), `barW` m wide. */
export const ZOMBIE_VIEW = {
  near: [1000, 800, 400],
  far: [2000, 800],
  // Ranked variants after the common ones in ZGEO. Extra instances spill to the next available LOD.
  ranked: [[128, 640, 640], [640], [128, 64]],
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

/** Boss model segment detail (`BruteRig` detail): seen from RTS distance, a quarter of the full-detail triangles. */
export const BOSS_DETAIL = 0.5;

/** Bloom strength, radius, threshold: softer than the render default so rune glyphs and eyes glow without haze. */
export const BLOOM = [0.34, 0.42, 1.0] as const satisfies readonly [number, number, number];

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
    /** construction progress fill (old gold), kept apart from the hp colours */
    build: [0.78, 0.6, 0.3],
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
  w: 0.56,
  h: 0.94,
  /** Base sinks this far into its anchor per unit of size, m. */
  sink: 0.05,
  lights: 14,
  /** nearest lit flames considered per light, and the least gap between two lit ones (m): a cluster gets one */
  candidates: 4,
  gap: 6,
  color: 0xff9842,
  /** Light intensity and range per unit of flame size, `lightY` above it, dimmed by up to 2 × `flicker` (noise, Hz),
   *  softened to `dayScale` by day so midday braziers don't glare while nighttime glows richly. */
  intensity: 26,
  dayScale: 0.35,
  range: 22,
  lightY: 1.35,
  flicker: 0.11,
  flickerHz: 4.2,
} as const satisfies Record<string, number>;
/** Damaged buildings (hp fraction): fire below BLD_RULES.ignite, out again above `douse`. */
export const DAMAGE_FX = { douse: 0.45 } as const satisfies Record<string, number>;
/** Building view feel; rates are per second. */
export const BUILDING_FX = {
  /** a site: the model shows below a cut rising to its top with progress, a faint neutral outline (rgb;
   *  brightness rim × fresnel + scan × scan lines of freq per m moving speed m/s; alpha × brightness) above it, and
   *  wooden scaffolding: corner posts (pole m thick) on a square of span × width reaching above m over the cut, with
   *  beams ringing the cut; dust rises meanwhile */
  site: {
    rgb: [0.8, 0.78, 0.7],
    rim: 0.55,
    scan: 0.12,
    scanFreq: 7,
    scanSpeed: 1.5,
    alpha: 0.3,
    span: 1.08,
    pole: 0.12,
    above: 0.5,
  },
  siteDust: { rate: 6, spd: 0.6, size: 0.6 },
  /** repair sparks within ± area / 2 of the width, between yMin and yMin + yRange × height; walls at wallY m */
  repairSparks: { rate: 5, wallRate: 1.5, n: 3, spd: 2.5, area: 0.8, yMin: 0.3, yRange: 0.5, wallY: 1.4 },
  /** ballista turret: pivot height, aim catch-up rate, recoil depth (m) that recovers at recoilBack per s; aim
   *  error (rad) below which a turret counts as settled and its view stops updating */
  turret: { y: 0, split: 1.32, aim: 6, recoil: 0.05, recoilBack: 3, still: 1e-3 },
  /** a fire sits within ± area / 2 of the width at y × height, scale size + perW × width */
  fire: { area: 0.4, y: 0.45, size: 0.9, perW: 0.15 },
  /** the hp bar shows for hitT s after a hit (always while building, repairing or selected), y m above the roof,
   * size + perW × width long, at most max */
  /** `buildGap`: the construction bar sits this far (m) under the hp bar */
  bar: { hitT: 5, y: 0.6, size: 0.8, perW: 0.45, max: 3, buildGap: 0.22 },
} as const;
/** Manual save slots 1..SAVE_SLOTS; slot 0 is the quick save / autosave (K, L, page hidden). */
export const SAVE_SLOTS = 6;
/** World sounds (sound-at.ts): heard up to `range` m from the camera's look-at point, quieter with distance. */
export const SOUND_SPATIAL = { range: 80 } as const;
/** RTS camera: zoom (distance) range and pitch over it, speeds, menu orbit, start pose (pans within the map). */
export const CAMERA = {
  /** distance to the look-at point, m; pitch eases from near to far across [zoomNear, zoomFar] */
  minDist: BUILDING_STUDY ? 4 : 14,
  maxDist: 130,
  pitchNear: 0.72,
  pitchFar: 1.08,
  zoomNear: 14,
  zoomFar: 115,
  /** pan speed per m of distance, 1/s; key rotation rad/s; drag rotation rad per px; wheel zoom per 100 delta */
  pan: 1.1,
  rotKeys: 1.6,
  rotDrag: 0.006,
  wheel: 1.12,
  /** distance / yaw easing rate, 1/s; menu orbit rad/s; edge pan margin px */
  ease: 10,
  orbit: 0.05,
  edge: 8,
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
/** HUD: live parts re-render every `refreshS` s; the minimap canvas is `miniPx` HUD px square (its backing store has
 * one pixel per device pixel); at most `toastMax` toasts,
 *  each shown `toastTtlMs[severity]` then fading for `toastFadeMs`, the deny sound of one refusal reason not
 *  repeating within `errSoundMs`, and the last `msgLogMax` kept in the message log; tooltips sit `tipGap` px from
 *  their element and the screen edges or `tipCursor` px from the pointer, show after hovering `tipDelayMs` (at
 *  once within `tipWarmMs` of the last one hiding); a group key pressed twice within `groupJumpMs` moves the camera.
 *  `miniPx` must agree with the stylesheet (hud/layout.test.ts). */
export const HUD = {
  refreshS: 0.15,
  miniPx: 300,
  toastMax: 3,
  msgLogMax: 50,
  toastTtlMs: { info: 3500, good: 3500, warn: 4500, bad: 6000 },
  toastFadeMs: 700,
  errSoundMs: 600,
  tipGap: 8,
  tipCursor: 18,
  tipDelayMs: 300,
  tipWarmMs: 400,
  groupJumpMs: 400,
  /** a decree card ignores clicks and keys this long after the 3-choice appears (no pick by a stray click) */
  boonArmMs: 400,
  holdMs: { delay: 350, repeat: 120 }, // mouse held on gear in upgrade mode: upgrades after delay, then every repeat
} as const;
/** Lobby: the preview is laid out once the settings rest for `previewWait` ms; the camp dot is `campDot` × the
 *  preview's width on each side of the centre. */
export const LOBBY = { previewWait: 120, campDot: 0.02 } as const;
/** Without a first frame by then, the error overlay asks to reload, ms. */
export const LOAD_TIMEOUT_MS = 25_000;
/** Building placement: the range ring (a band from `inner` × radius to the radius, colour, opacity, y m), the thump
 *  volume when something was built, how near (px) a click must land to pick a soldier, the territory overlay's fade
 *  rate (1/s) while placing, and the longest
 *  dragged row of non-wall buildings. */
export const PLACE_VIEW = {
  range: { inner: 0.985, color: [1.6, 0.9, 0.3], opacity: 0.7, y: 0.07 },
  /** glow gain applied to the palette's placeOk / placeBad colours (additive overlay is brighter than 1) */
  okGain: 1.5,
  badGain: 1.8,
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
  /** an enemy faction's spread ground (the horde's rot), where explored */
  rot: 'rgba(110,20,24,0.32)',
  /** an enemy building once scouted */
  foe: '#a8262c',
  woodWall: '#8a6a44',
  stoneWall: '#a9a6a0',
  cc: '#ffb347',
  building: '#e6dcc6',
  buildingMin: 1.5,
  zombieSize: 1.6,
  bossSize: 5,
  /** neutral camps by tier, easy to hard (rings, px radius; shown through the fog), and items on the ground */
  camp: ['#9bdc6e', '#ffd27a', '#f0704f'],
  campR: 4,
  campPulse: { seconds: 6, period: 1.5, grow: 5 },
  /** Landmarks of a hand-made map (minimap-camps.ts drawSites): diamond half-size (px); held, free, unopened
   *  treasure. */
  siteR: 4.5,
  site: { ours: '#6cc8ff', free: '#e8e2d0', cache: '#ffcf4a' },
  loot: '#7fe7ff',
  lootSize: 2.6,
  soldierSize: 2.4,
  /** under-attack ping: largest ring radius, px (colours: data/palette.ts) */
  alertR: 9,
  /** player ping ring colour */
  ping: '#5ee0ff',
  /** camera outline: bone over a dark line of `viewShadeW` px, so it reads on snow and on the dark alike */
  view: 'rgba(236,227,208,0.88)',
  viewShade: 'rgba(0,0,0,0.6)',
  viewShadeW: 2.5,
  viewClamp: 220,
  /** dark edge around buildings, soldiers and the boss, so a marker reads on any ground */
  outline: 'rgba(0,0,0,0.7)',
  /** fog of war: never-seen ground (the console well's warm near-black), and explored ground out of sight */
  fogDark: '#070605',
  fogDim: 'rgba(0,0,0,0.5)',
} as const;
/** Gear on the ground (loot-view.ts, loot-labels.ts): up to `max` shown; sky pillars, rune circles, relics, plates. */
export const LOOT_VIEW = {
  max: 64,
  beamR: 0.22,
  pulse: 2.6,
  pulseAmt: 0.22,
  beamAlpha: 0.22,
  gem: 0.4,
  gemY: 0.58,
  bob: 0.11,
  spin: 1.8,
  pickPx: 24,
  hoverScale: 1.55,
  labelY: 3.85,
} as const;

/** Replay playback: the bar's speeds, a keyframe (a whole-sim snapshot) every `keyEvery` steps so a seek re-simulates
 *  at most that many, and the ms per frame a seek may spend re-simulating. */
export const REPLAY = { speeds: [0.5, 1, 2, 4, 8], keyEvery: 1200, seekMs: 20 } as const;
/** HUD zoom (hud/ui-zoom.ts): the HUD is laid out on a canvas `baseH` CSS px tall and scaled to the window's height
 *  (CSS px already carry the OS display scale, so it is never applied twice), never below `min`. Above `hiDpi` device
 *  px per layout px the icons and pictures use their 2× art. */
export const UI_ZOOM = { baseH: 1080, min: 0.55, hiDpi: 1.25 } as const;
