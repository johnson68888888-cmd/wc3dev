// Sun arc over the day (sun-arc.ts): the directional light's elevation and azimuth follow the wave clock. View only.
export const SUN = {
  /** elevation, rad: just after dawn / before dusk (long shadows) and at mid-day (shortest) */
  low: 0.3,
  high: 1.1,
  /** azimuth, rad: centre of the arc (mid-day) and the total sweep from dawn to dusk */
  az: -2.2,
  sweep: 1.6,
} as const;
