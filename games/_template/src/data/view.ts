// View numbers: camera, lights, colours, effect sizes. Tune the look here, one value per line.
export const VIEW = {
  background: 0x10161c,
  camera: { fov: 45, near: 0.1, far: 200, x: 0, y: 26, z: 22 },
  hemi: { sky: 0xbfd8ff, ground: 0x203018, intensity: 1.2 },
  sun: { color: 0xffffff, intensity: 2, x: 6, y: 12, z: 4 },
  ground: { dark: 0x23392c, light: 0x2d4a38, roughness: 0.9 },
  player: { radius: 0.5, color: 0x4fc3f7 },
  coin: {
    radius: 0.4,
    depth: 0.08,
    height: 0.6,
    color: 0xffc640,
    glow: 0x7a4a00,
    /** glow brightness swings base ± swing, pulse rad/s */
    pulse: 5,
    glowBase: 0.8,
    glowSwing: 0.4,
    spinMs: 400,
    metalness: 0.8,
    roughness: 0.3,
  },
  /** Pickup flash: pooled rings `lift` m above the ground grow to (1 + grow) × their size and fade over `life` s. */
  ring: { pool: 8, life: 0.5, inner: 0.5, outer: 0.65, color: 0xffe08a, lift: 0.05, grow: 2 },
} as const;
/** Without a first frame by then, the error overlay asks to reload, ms. */
export const LOAD_TIMEOUT_MS = 20_000;
