// Shared audio budget constants, weather/thunder parameters, ground surfaces and fire bed tuning.

/** Most one-shot sources alive at once; a sound is refused when it would pass its priority tier's share of this. */
export const VOICE_CAP = 64;
/**
 * Share of the cap each priority tier may fill: 0 ambient chatter (groan, twang, thump, ack, deny, step, hit),
 * 1 combat/tactical alerts (alert, boom, zap, heal, cast, build, forge, coin, loot), 2 dramatic/heroic (crash, slam,
 * bell, horn, roar, thunder, fanfare).
 */
export const TIER_LIMIT = [0.5, 0.75, 1] as const;
export type Tier = 0 | 1 | 2;
/** Length of the shared noise buffer, seconds. */
export const NOISE_SEC = 2;

export type WeatherKind = 'clear' | 'rain' | 'snow' | 'fog';
/** Looping bed per weather (none for clear / fog): filter `freq` Hz / `q`, gain, centre drift `drift` Hz at `rate` Hz
 *  (the snow wind's swell), fade `fade` s. */
export const WEATHER_BED = {
  rain: { freq: 3400, q: 0.45, gain: 0.1, drift: 0, rate: 0, fade: 2 },
  snow: { freq: 320, q: 0.7, gain: 0.055, drift: 140, rate: 0.12, fade: 3 },
} as const;
/** Thunder: sound travels `speed` m/s; the rumble's low-pass sweeps `cut0` to `cut1` Hz over its length (`dur[0]` s
 *  far away, `dur[1]` s overhead); `farDist` m is as far as it is heard at `far` of full gain. */
export const THUNDER = {
  speed: 340,
  peak: 0.9,
  cut0: 1150,
  cut1: 68,
  dur: [2.6, 5.2],
  farDist: 3000,
  far: 0.35,
  sub: 40,
} as const;

export type Surface = 'dirt' | 'snow' | 'wet' | 'stone';
export const SURFACES: readonly Surface[] = ['dirt', 'snow', 'wet', 'stone'];

/** Fire crackle bed: loop length `loop` s of flame roar plus wood pops (`pops` per second, decay `dec` s) through a
 *  band-pass at `freq` Hz / `q`, full-level gain `gain`, gain glides over `fade` s; changes under `step` are
 *  ignored. */
export const FIRE_BED = {
  loop: 3.5,
  pops: 16,
  dec: 0.028,
  freq: 1900,
  q: 0.65,
  gain: 0.12,
  fade: 0.4,
  step: 0.02,
} as const;
/** Master gain at full volume (headroom for the mastering compressor). */
export const MASTER = 0.7;
/** Placed sounds quieter than this are not played at all (they would only use up voices). */
export const MIN_SPOT_GAIN = 0.01;
