// Lightning rules (lightning-strike.ts): in rain, every `period` s a strike happens with chance `odds`; it samples up
// to `tries` random cells for a standing tree to light.
export const LIGHTNING = {
  period: 10,
  odds: 0.5,
  tries: 24,
} as const satisfies Record<string, number>;
