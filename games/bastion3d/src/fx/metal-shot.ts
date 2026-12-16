// In-game projectile. The fluted metal and its rings share a lit shader with the faceted spell props.
import { LatheGeometry, Vector2 } from 'three/webgpu';

const profile = [
  [0, -0.49],
  [0.054, -0.49],
  [0.073, -0.46],
  [0.073, -0.39],
  [0.06, -0.38],
  [0.06, -0.35],
  [0.072, -0.34],
  [0.072, -0.155],
  [0.058, -0.09],
  [0.038, -0.042],
  [0, 0],
];
export const silverRound = new LatheGeometry(
  profile.map(([r, h]) => new Vector2(r, h)),
  12,
)
  .rotateX(Math.PI / 2)
  .toNonIndexed();
