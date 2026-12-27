// Plague King boss GLB view tuning: bind height, glow, clip timing, footstep cadence, breath origin, and death fall.

export const BOSS_GLB = {
  /** Drawn bind-pose height (m): hunched stance ≈ 5.3 m, chest center ≈ 3.45 m (matches ZT[boss].hitY = 3.55). */
  height: 6,
  /** Source height at rest, verified against all the vertices before shipping. */
  restH: 2.002957676812658,
  /** Base emissive strength (crown emerald, abdominal core, amber eyes) plus phase-3 rage and hit-flash boosts. */
  glow: 3.0,
  rageGlow: 1.4,
  ragePulse: 0.45,
  ragePulseHz: 6,
  hurtGlow: 0.85,
  /** Albedo tint on hit flash and phase-3 enrage (opaque MeshStandardMaterial, shares hero GLB pipelines). */
  hurtTint: [1.21, 1.06, 0.97] as readonly [number, number, number],
  rageTint: [0.92, 1.12, 0.88] as readonly [number, number, number],
  /** Crossfade durations (s) between boss acts. */
  fade: { act: 0.14, walk: 0.22, die: 0.16 },
  /** Ground speed (m/s) that Walk & Charge clips were keyed at (scaled to `height`), with playback rate bounds. */
  walk: { natural: 3.03, min: 0.65, max: 1.85 },
  charge: { natural: 3.48, min: 0.9, max: 2.4 },
  /** Clip fractions where left/right clawed feet plant during Walk & Charge cycles. */
  stepPhases: [0.22, 0.72] as readonly [number, number],
  /** Plague breath emission window (s from roar start) and mouth offset forward/up from head or root (m). */
  breath: { from: 0.35, until: 2.45, headFwd: 0.78, headUp: -0.17, fallbackY: 4.2, fallbackFwd: 1.55 },
  /** Death collapse: mocap Die clip runs ~2.77 s, slam VFX fires on back impact, corpse sinks afterwards. */
  die: { slamAt: 1.65, sinkAt: 3.6, sink: 0.75 },
} as const;
