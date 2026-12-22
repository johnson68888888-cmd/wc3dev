// View-only tuning of soldiers, garrisons and heroes (crowds, rings, markers, poses); the sim never reads it.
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
  ring: { max: 400, segments: 48, inner: 0.48, outer: 0.52, color: [0.37, 1.42, 0.35], opacity: 0.84, y: 0.07 },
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
/** Garrisoned soldiers on battlements (garrison-view.ts): drawn at `perchScale`, turning toward their aim at `turnRate`
 *  /s; a kept target yields only to a zombie under `switchD2` × its squared distance. A cooldown jump over `shotCdJump`
 *  s is a shot: the recoil plays for `recoilMax` s, the attack pose holds `aimHold` s, and the shot age stops counting
 *  at `shotAgeMax` (a new slot starts at `shotAgeStart`). Idle variant per slot: (building × vrBld + slot × vrSlot)
 *  mod vrMod. */
export const GARRISON_VIEW = {
  turnRate: 8,
  switchD2: 0.75,
  shotCdJump: 0.05,
  recoilMax: 1.2,
  aimHold: 0.7,
  shotAgeMax: 5,
  shotAgeStart: 2,
  vrBld: 7,
  vrSlot: 3,
  vrMod: 11,
} as const satisfies Record<string, number>;
/** Hero drawing (守夜人, 铸铁守卫): per cast, the shot leaves `release` s into the pose (its effects wait for it) and the
 * pose ends after `dur` s. Glow of runes, lantern and bolt: `idle` at rest, `peak` at a release, fading `fade`/s. */
export const HERO_VIEW = {
  cast: {
    pierce: { release: 0.22, dur: 0.95 },
    flare: { release: 0.2, dur: 0.9 },
    dawn: { release: 0.32, dur: 1.4 },
    stomp: { release: 0.24, dur: 0.9 },
    bulwark: { release: 0.2, dur: 0.85 },
    unbowed: { release: 0.2, dur: 1.15 },
    windwalk: { release: 0.14, dur: 0.55 },
    dash: { release: 0.08, dur: 0.48 },
    bladestorm: { release: 0.12, dur: 0.45 },
    frostnova: { release: 0.22, dur: 0.82 },
    raiseghoul: { release: 0.28, dur: 0.95 },
    frostwyrm: { release: 0.36, dur: 1.35 },
    awaken: { release: 0.8, dur: 1.6 },
  },
  glow: { idle: 0.35, peak: 3, fade: 2.5 },
} as const;
