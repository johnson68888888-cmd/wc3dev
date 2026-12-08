// Scorch-mark numbers (view only).

/** Scorch marks (scorch-view.ts) under burning trees: `max` pooled, each `r` m in radius, grows in over `grow` s
 *  (the tree's burn time), lasts `life` s (fades over the last `fadeOut`); rain (ground wetness 1) ages it `rain` ×
 *  faster; lifted `y` m, ink `dark` / `alpha`. */
export const SCORCH = {
  max: 160,
  r: 1.3,
  grow: 6,
  life: 240,
  fadeOut: 90,
  rain: 3,
  y: 0.02,
  dark: 0.05,
  alpha: 0.8,
} as const satisfies Record<string, number>;
