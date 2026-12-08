// Soldier torches at night (soldier-torch.ts): a ground light pool under each of the nearest soldiers, a flame-coloured
// point light on the nearest few. Colour is FLAMES.color.
export const TORCH = {
  /** Soldiers carrying a ground pool at most. */
  max: 24,
  /** Point lights (constant count, intensity 0 when free); the nearest soldiers get them. */
  lights: 3,
  /** Only soldiers within this many m of the camera look-at carry a torch. */
  reach: 45,
  /** Pool size, as a flame's `s` (light-pool.ts LIGHT_POOL: radius and strength follow it). */
  size: 0.3,
  /** Point light: intensity at full night, range m, height above the ground m. */
  intensity: 6,
  range: 9,
  lightY: 1.6,
} as const satisfies Record<string, number>;
