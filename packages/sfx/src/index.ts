// @wc3dev/sfx: studio audio-atlas + procedural fallback SFX, music and ambience (Web Audio).
export type { AckKind, AckVoice } from './ack.ts';
export type { AmbienceKind } from './ambience.ts';
export type { AtlasSlice, SfxAtlas } from './bank.ts';
export { addFmHit, addNoise, addSweep, polish, scatter } from './dsp.ts';
export type { Cue } from './fx-cue.ts';
export type { CastKind } from './fx-magic.ts';
export type { FanfareKind } from './fx-ui.ts';
export type { MusicMood } from './music-score.ts';
export { Sfx, type SfxBus } from './sfx.ts';
export { MIN_SPOT_GAIN, type Surface, type WeatherKind } from './sfx-data.ts';
export { type Spot, spatial } from './spatial.ts';
