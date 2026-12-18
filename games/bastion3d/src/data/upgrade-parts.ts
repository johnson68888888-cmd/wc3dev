// Source cuts and contact points for upgraded sawmill chimneys and the ballista carriage, in metres.
import { BOLT_LIFT } from './shots.ts';

const stack = {
  single: true,
  x: 0.54,
  z: -0.45,
  radius: 0.19,
  cut: 1.67,
  scale: 1.69,
  out: 0.54,
  base: 1.85,
  offset: -0.45,
};
export const UPGRADE_PARTS = [
  { source: 'saw', targets: ['saw2', 'saw3'], part: stack },
  { source: 'saw', targets: ['saw3'], part: { ...stack, scale: 2.33, out: -0.32, offset: -0.71, base: 1.79 } },
  {
    source: 'ballista',
    targets: ['ballista2'],
    part: {
      single: true,
      x: 0,
      z: 0,
      radius: 1.6,
      cut: 0.64,
      ceiling: 1.37,
      scale: 1,
      out: 0,
      base: 0.64 + BOLT_LIFT,
      offset: 0,
    },
  },
] as const;
