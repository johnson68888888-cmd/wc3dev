// World sounds placed by the camera: gain by distance from its look-at point, pan by screen side (UI uses `Snd`).
import {
  type AckKind,
  type AckVoice,
  type CastKind,
  type Cue,
  MIN_SPOT_GAIN,
  type Spot,
  type Surface,
} from '@wc3dev/sfx';
import { LORD_CUES, type LordClip } from '../data/caldera-sound.ts';
import { EVENT_PICK } from '../data/event-fx.ts';
import { delayFor, SOUND_DELAY } from '../data/sound-delay.ts';
import { COURT_CUES, type CourtSound } from '../data/tide-sound.ts';
import { SOUND_SPATIAL } from '../data/view.ts';
import { CAM } from '../render/camera.ts';
import { G } from '../sim/game-state.ts';
import { Snd } from './sound.ts';
import { soundReach } from './sound-block.ts';
import { spotAt } from './spot.ts';

let vol = 0;
let sample = '';
let style: Cue | undefined;
let surface: Surface = 'dirt';
let ackKey = '';
let ackVoice: AckVoice | null = null;
let ackKind: AckKind = 'select';

function fire(spot: Spot, play: () => void, v: number, s: Surface, key: string, cue?: Cue): void {
  sample = key;
  style = cue;
  vol = v;
  surface = s;
  Snd.at(spot, play);
}

/** A delayed sound emitted at step `emitStep` is void once the clock is behind it (restart / load rewound it). */
export function stale(emitStep: number, nowStep: number): boolean {
  return emitStep > nowStep;
}

function fireLate(spot: Spot, play: () => void, v: number, s: Surface, emitStep: number, key: string, cue?: Cue): void {
  if (!stale(emitStep, G.step)) fire(spot, play, v, s, key, cue);
}

// Zaps share a single 65 ms mixer cooldown. Keep the first audible hit at each browser
// timer deadline in this event batch, including immediate hits. Recorded cues stay separate.
const zapDelays = new Uint8Array(Math.ceil(SOUND_DELAY.maxDelay * 1000) + 1);
let groupZaps = false;
export function groupLightning(active: boolean): void {
  groupZaps = active;
  if (active) zapDelays.fill(0);
}

/** Plays what `play` starts (Snd calls) as if it came from ground point (x, z), `delayFor(distance)` seconds later. */
function sndAt(x: number, z: number, play: () => void, v = 0, s: Surface = 'dirt', key = '', cue?: Cue): void {
  if (!Snd.on) return;
  const dx = x - CAM.tx;
  const dz = z - CAM.tz;
  const d2 = dx * dx + dz * dz;
  // reach only shrinks the range: past the plain range the sound is silent, skip the occlusion samples
  if (d2 >= SOUND_SPATIAL.range * SOUND_SPATIAL.range) return;
  const delay = delayFor(Math.sqrt(d2));
  const slot = groupZaps && play === zap ? Math.floor(delay * 1000) : -1;
  if (slot >= 0 && zapDelays[slot]) return;
  const spot = spotAt(x, z, CAM.tx, CAM.tz, CAM.yaw, SOUND_SPATIAL.range * soundReach(x, z, CAM.tx, CAM.tz));
  if (spot.gain < MIN_SPOT_GAIN) return;
  if (slot >= 0) zapDelays[slot] = 1;
  if (delay === 0) fire(spot, play, v, s, key, cue);
  else setTimeout(fireLate, delay * 1000, spot, play, v, s, G.step, key, cue);
}

// Per-event sounds below hand `Snd.at` a module-level function (arguments in module vars), so no closure per event;
// a delayed one carries its arguments through setTimeout.
function groan(): void {
  Snd.groan();
}
function crack(): void {
  Snd.crack();
}
function twang(): void {
  Snd.twang(vol);
}
function step(): void {
  Snd.step(surface, vol);
}
function thump(): void {
  Snd.thump(vol);
}
function crash(): void {
  Snd.crash();
}
function bell(): void {
  Snd.slam(true);
}
function slam(): void {
  Snd.slam();
}
function slash(): void {
  Snd.slash(vol);
}
function hit(): void {
  Snd.hit(false);
}
function crit(): void {
  Snd.hit(true);
}
function splat(): void {
  Snd.splat(false);
}
function splatFire(): void {
  Snd.splat(true);
}
function boom(): void {
  Snd.boom(vol);
}
function frost(): void {
  Snd.frost(false);
}
function frostHeavy(): void {
  Snd.frost(true);
}
function zap(): void {
  Snd.zap();
}
function heal(): void {
  Snd.heal();
}
function build(): void {
  Snd.build(false);
}
function upgrade(): void {
  Snd.build(true);
}
function coin(): void {
  Snd.coin();
}
function loot(): void {
  Snd.loot(vol);
}
const CAST_FN: Record<CastKind, () => void> = {
  fire: () => Snd.cast('fire'),
  dark: () => Snd.cast('dark'),
  wind: () => Snd.cast('wind'),
  arcane: () => Snd.cast('arcane'),
};

export function crackAt(x: number, z: number): void {
  sndAt(x, z, crack);
}
export function bellAt(x: number, z: number): void {
  sndAt(x, z, bell);
}
export function groanAt(x: number, z: number): void {
  sndAt(x, z, groan);
}

/** Bow twang of a bolt of `scale`: loud for big bolts. */
export function twangAt(x: number, z: number, scale: number): void {
  sndAt(x, z, twang, scale > EVENT_PICK.twang.bigScale ? EVENT_PICK.twang.big : EVENT_PICK.twang.small);
}

export function stepAt(x: number, z: number, s: Surface, v: number): void {
  sndAt(x, z, step, v, s);
}
export function thumpAt(x: number, z: number, v: number): void {
  sndAt(x, z, thump, v);
}
export function crashAt(x: number, z: number): void {
  sndAt(x, z, crash);
}
export function slamAt(x: number, z: number): void {
  sndAt(x, z, slam);
}
export function slashAt(x: number, z: number, v = 1): void {
  sndAt(x, z, slash, v);
}
export function hitAt(x: number, z: number, isCrit = false): void {
  sndAt(x, z, isCrit ? crit : hit);
}
export function ruptureAt(x: number, z: number, fire = false): void {
  sndAt(x, z, fire ? splatFire : splat);
}
export function boomAt(x: number, z: number, v = 1): void {
  sndAt(x, z, boom, v);
}
export function frostAt(x: number, z: number, heavy = false): void {
  sndAt(x, z, heavy ? frostHeavy : frost);
}
export function zapAt(x: number, z: number): void {
  sndAt(x, z, zap);
}
export function healAt(x: number, z: number): void {
  sndAt(x, z, heal);
}
export function castAt(x: number, z: number, kind: CastKind): void {
  sndAt(x, z, CAST_FN[kind]);
}
/** A sound mixed for one fighter's move. */
function recording(): void {
  if (style) Snd.playCue(sample, style, vol);
}
export function cueAt(x: number, z: number, key: string, cue: Cue, scale = 1): void {
  sndAt(x, z, recording, scale, 'dirt', key, cue);
}
/** A beat of the mountain lord's cast. */
export function lordAt(x: number, z: number, clip: LordClip): void {
  cueAt(x, z, `lord:${clip}`, LORD_CUES[clip]);
}
/** A beat of a move of the sunken court. */
export function courtAt(x: number, z: number, clip: CourtSound): void {
  cueAt(x, z, `court:${clip}`, COURT_CUES[clip]);
}
export function buildAt(x: number, z: number, isUpgrade = false): void {
  sndAt(x, z, isUpgrade ? upgrade : build);
}
export function coinAt(x: number, z: number): void {
  sndAt(x, z, coin);
}
export function lootAt(x: number, z: number, tier: number): void {
  sndAt(x, z, loot, tier);
}

function ack(): void {
  if (ackVoice) Snd.ack(ackKey, ackVoice, ackKind);
}

/** Plays an immediate spatially placed unit voice callout at `(x, z)` when inside audible range. */
export function ackAt(x: number, z: number, key: string, voice: AckVoice, kind: AckKind): void {
  const dx = x - CAM.tx;
  const dz = z - CAM.tz;
  if (dx * dx + dz * dz >= SOUND_SPATIAL.range * SOUND_SPATIAL.range) return;
  ackKey = key;
  ackVoice = voice;
  ackKind = kind;
  const spot = spotAt(x, z, CAM.tx, CAM.tz, CAM.yaw, SOUND_SPATIAL.range * soundReach(x, z, CAM.tx, CAM.tz));
  Snd.at(spot, ack);
}
