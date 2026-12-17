// Shared cross-sections for quills, cut edges and impact shards.
import type { Ink, StrokeInk } from './strike-batch.ts';
export const hues: readonly Ink[] = [
  [5.9, 3.1, 0.35],
  [5.4, 0.57, 0.028],
  [5.8, 0.038, 0.09],
  [0.11, 2.35, 6.9],
];
export const gold: StrokeInk = [
  [-1, 0.66, 0.19, 0.003, 0],
  [-0.35, 2.59, 1.08, 0.031, 0.54],
  [0, 6.2, 4.07, 1.63, 1],
  [0.31, 3.8, 1.55, 0.11, 0.58],
  [1, 0.86, 0.29, 0.007, 0],
];
export const down: StrokeInk = [
  [-1, 2.56, 0.94, 0.03, 0.04],
  [-0.3, 1.3, 0.43, 0.028, 0.71],
  [0, 5.58, 3.55, 1.47, 0.99],
  [0.24, 2.41, 1.4, 0.29, 0.71],
  [1, 4.56, 3.11, 0.9, 0.12],
];
export const ember: StrokeInk = [
  [-1, 1.36, 0, 0.018, 0],
  [-0.4, 3.17, 0.012, 0.015, 0.44],
  [0, 6.38, 0.5, 0.27, 1],
  [0.21, 4.35, 0.016, 0.02, 0.81],
  [1, 0.5, 0.001, 0.01, 0],
];
export const voidInk: StrokeInk = [
  [-1, 1.89, 0.001, 0.03, 0],
  [-0.6, 0.23, 0, 0.013, 0.88],
  [0, 0.009, 0.002, 0.013, 0.96],
  [0.69, 0.02, 0.001, 0.009, 0.92],
  [1, 2.93, 0.01, 0.018, 0.93],
];
export const clip = (v: number): number => Math.max(0, Math.min(1, v));
export const arch = (v: number): number => Math.max(0, Math.sin(Math.PI * v));
