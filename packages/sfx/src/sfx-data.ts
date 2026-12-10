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

export type Surface = 'dirt' | 'snow' | 'wet' | 'stone';
/** Footfall per surface: noise through a `type` filter at `freq` Hz / `q`, attack `a` s, decay `dec` s, noise gain;
 *  a sine `tone` Hz (0: none) of gain `tg`, decay `td` s; `splash` adds a second, brighter noise burst (wet). */
export const STEP_VOICE: Record<
  Surface,
  {
    type: BiquadFilterType;
    freq: number;
    q: number;
    a: number;
    dec: number;
    gain: number;
    tone: number;
    tg: number;
    td: number;
    splash: boolean;
  }
> = {
  dirt: {
    type: 'lowpass',
    freq: 700,
    q: 0.7,
    a: 0.006,
    dec: 0.09,
    gain: 0.5,
    tone: 85,
    tg: 0.35,
    td: 0.08,
    splash: false,
  },
  snow: { type: 'bandpass', freq: 2400, q: 0.6, a: 0.012, dec: 0.14, gain: 0.35, tone: 0, tg: 0, td: 0, splash: false },
  wet: {
    type: 'bandpass',
    freq: 1100,
    q: 0.9,
    a: 0.005,
    dec: 0.12,
    gain: 0.5,
    tone: 70,
    tg: 0.2,
    td: 0.07,
    splash: true,
  },
  stone: {
    type: 'bandpass',
    freq: 2800,
    q: 2.5,
    a: 0.002,
    dec: 0.05,
    gain: 0.55,
    tone: 210,
    tg: 0.25,
    td: 0.04,
    splash: false,
  },
};

/** Fire crackle bed: loop length `loop` s of sparse noise pops (`pops` per second, decay `dec` s) through a band-pass
 *  at `freq` Hz / `q`, full-level gain `gain`, gain glides over `fade` s; level changes under `step` are ignored. */
export const FIRE_BED = {
  loop: 3,
  pops: 14,
  dec: 0.03,
  freq: 2200,
  q: 0.8,
  gain: 0.12,
  fade: 0.4,
  step: 0.02,
} as const;
/** Master gain at full volume (headroom for the compressor). */
export const MASTER = 0.7;
/** Placed sounds quieter than this are not played at all (they would only use up voices). */
export const MIN_SPOT_GAIN = 0.01;
