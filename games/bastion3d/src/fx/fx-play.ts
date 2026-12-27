// Plays an effect recipe (data/event-fx.ts) at a point: particles, flash, shock ring, sound, camera shake. View only.

import { Snd } from '../audio/sound.ts';
import {
  bellAt,
  boomAt,
  buildAt,
  castAt,
  coinAt,
  crashAt,
  frostAt,
  healAt,
  hitAt,
  lootAt,
  ruptureAt,
  slamAt,
  slashAt,
  thumpAt,
  zapAt,
} from '../audio/sound-at.ts';
import { stampCrater } from '../boss/crater-view.ts';
import { craterRadius } from '../data/crater.ts';
import { type FxRecipe, type FxSound, PRESENT } from '../data/event-fx.ts';
import { RECORDED } from '../data/recorded-fx.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { groundY } from '../world/heights.ts';
import { fxCrack, fxDebris, fxFlash, fxShock } from './fx.ts';
import { fxBlood, fxDust, fxEmbers, fxSparks } from './particles.ts';

/** Handler of one sim event kind; the meaning of x, y, z, v, id depends on the kind (see events.ts). */
export type OnEvent = (x: number, y: number, z: number, v: number, id: number) => void;

const SOUND_AT: Record<FxSound, (x: number, z: number) => void> = {
  crash: crashAt,
  slam: slamAt,
  bell: bellAt,
  roar: () => Snd.roar(),
  horn: () => Snd.horn(),
  boom: (x, z) => boomAt(x, z),
  frost: (x, z) => frostAt(x, z, false),
  frostHeavy: (x, z) => frostAt(x, z, true),
  zap: zapAt,
  heal: healAt,
  slash: (x, z) => slashAt(x, z),
  hit: (x, z) => hitAt(x, z, false),
  crit: (x, z) => hitAt(x, z, true),
  splat: (x, z) => ruptureAt(x, z, false),
  splatFire: (x, z) => ruptureAt(x, z, true),
  castFire: (x, z) => castAt(x, z, 'fire'),
  castDark: (x, z) => castAt(x, z, 'dark'),
  castWind: (x, z) => castAt(x, z, 'wind'),
  castArcane: (x, z) => castAt(x, z, 'arcane'),
  build: (x, z) => buildAt(x, z, false),
  upgrade: (x, z) => buildAt(x, z, true),
  coin: coinAt,
  loot0: (x, z) => lootAt(x, z, 0),
  loot1: (x, z) => lootAt(x, z, 1),
  loot2: (x, z) => lootAt(x, z, 2),
  loot3: (x, z) => lootAt(x, z, 3),
  loot4: (x, z) => lootAt(x, z, 4),
  level: () => Snd.fanfare('level'),
  capture: () => Snd.fanfare('capture'),
  alert: () => Snd.alert(),
};

/** Spatial sounds play from the event point; map-wide alerts, horns, roars and fanfares play on the FX bus. */
function playSounds(r: FxRecipe, x: number, z: number): void {
  if (!Snd.on || (Snd.atlasReady && RECORDED.has(r))) return;
  const { thump, sound } = r;
  if (thump) thumpAt(x, z, thump);
  if (sound) SOUND_AT[sound](x, z);
}

/** Particles of a recipe; `y` is the absolute height. */
function playParticles(r: FxRecipe, x: number, y: number, z: number, size: number): void {
  if (r.blood) fxBlood(x, y + r.blood[0], z, r.blood[1], r.blood[2]);
  if (r.sparks) fxSparks(x, y + r.sparks[0], z, r.sparks[1], r.sparks[2]);
  if (r.dust) fxDust(x, z, r.dust[0], r.dust[1], r.dust[2], r.dust[3]);
  if (r.embers) fxEmbers(x, z, Math.round(r.embers[0] * size), r.embers[1] * size);
}

/** Debris, shock ring, flash and crack of a recipe. */
function playShapes(r: FxRecipe, x: number, y: number, z: number, size: number): void {
  if (r.debris) fxDebris(x, z, r.debris[0], r.debris[1], r.debris[2]);
  if (r.shock) fxShock(x, z, r.shock[0] * size, r.shock[1]);
  if (r.flash) fxFlash(x, y + r.flash[0], z, r.flash[1]);
  if (r.crack) fxCrack(x, z, r.crack);
  if (r.crater) stampCrater(x, z, craterRadius(r.crater, size));
}

/** Plays one effect recipe at (x, y, z); `size` scales its shock ring. Visuals are skipped off screen; sounds are not.
 *  `dy` is above the ground at (x, z), as every event's y is. */
export function play(r: FxRecipe, x: number, dy: number, z: number, size = 1): void {
  if (inView(x, z, PRESENT.fxSeenR)) {
    const y = dy + groundY(x, z);
    playParticles(r, x, y, z, size);
    playShapes(r, x, y, z, size);
  }
  playSounds(r, x, z);
  if (r.shake && (r.seenR === undefined || inView(x, z, r.seenR))) camShake(r.shake);
}
