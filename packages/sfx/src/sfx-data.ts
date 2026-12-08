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

/** Most one-shot sources alive at once; a sound is refused when it would pass its priority tier's share of this. */
export const VOICE_CAP = 64;
/**
 * Share of the cap each priority tier may fill: 0 ambient chatter (groan, twang, thump, ack, deny), 1 alert, 2 crash /
 * slam / horn / roar.
 */
export const TIER_LIMIT = [0.5, 0.75, 1] as const;
export type Tier = 0 | 1 | 2;
/** Length of the shared noise buffer, seconds. */
export const NOISE_SEC = 2;
