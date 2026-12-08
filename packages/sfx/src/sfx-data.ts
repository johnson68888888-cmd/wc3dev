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

export type WeatherKind = 'clear' | 'rain' | 'snow' | 'fog';
/** Looping noise bed per weather (none for clear / fog): band-pass `freq` Hz / `q`, gain, centre drift `drift` Hz at
 *  `rate` Hz (the snow wind's swell), fade `fade` s. */
export const WEATHER_BED = {
  rain: { freq: 3400, q: 0.45, gain: 0.1, drift: 0, rate: 0, fade: 2 },
  snow: { freq: 320, q: 0.7, gain: 0.05, drift: 140, rate: 0.12, fade: 3 },
} as const;
/** Thunder: sound travels `speed` m/s; the rumble's low-pass sweeps `cut0` to `cut1` Hz over its length (`dur[0]` s
 *  far away, `dur[1]` s overhead); `farDist` m is as far as it is heard at `far` of full gain. */
export const THUNDER = {
  speed: 340,
  peak: 0.9,
  cut0: 900,
  cut1: 70,
  dur: [2.5, 5],
  farDist: 3000,
  far: 0.35,
  sub: 42,
} as const;
