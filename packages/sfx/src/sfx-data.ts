// Note tables and curves of the horn and the boss roar.

type Wave = OscillatorType;

export const HORN: readonly (readonly [number, number])[] = [
  [110, 0.25],
  [165, 0.12],
  [220, 0.06],
];
export const ROAR_DUR = 1.9;
/** Soft clipping for the roar's distortion. */
export const ROAR_CURVE = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 512 - 1) * 3.5));
export const ROAR_VOICES: readonly (readonly [number, Wave])[] = [
  [58, 'sawtooth'],
  [87, 'sawtooth'],
  [43, 'square'],
];
