// What of the calamities is shown and heard: everything on a test page, on a map only what the player can see.
export const SIGHT = {
  /** Whether anything within r metres of the world point (x, z) may be shown. */
  sees: (_x: number, _z: number, _r: number): boolean => true,
  /** Whether nest `site` has been found. */
  knows: (_site: number | undefined): boolean => true,
};
