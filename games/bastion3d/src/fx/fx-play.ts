// Plays an effect recipe (data/event-fx.ts) at a point: particles, flash, shock ring, sound, camera shake. View only.

import { Snd } from '../audio/sound.ts';
import { crashAt, slamAt, thumpAt } from '../audio/sound-at.ts';
import { stampCrater } from '../boss/crater-view.ts';
import { fxRubble } from '../buildings/rubble-view.ts';
import { craterRadius } from '../data/crater.ts';
import { type FxRecipe, PRESENT } from '../data/event-fx.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { groundY } from '../world/heights.ts';
import { fxCrack, fxDebris, fxFlash, fxShock } from './fx.ts';
import { fxBlood, fxDust, fxEmbers, fxSparks } from './particles.ts';

/** Handler of one sim event kind; the meaning of x, y, z, v, id depends on the kind (see events.ts). */
export type OnEvent = (x: number, y: number, z: number, v: number, id: number) => void;

/** Thump, crash and slam come from the point; roar and horn are heard map-wide (the boss, the waves). */
function playSounds({ thump, sound }: FxRecipe, x: number, z: number): void {
  if (thump) thumpAt(x, z, thump);
  if (sound === 'crash') crashAt(x, z);
  else if (sound === 'slam') slamAt(x, z);
  else if (sound) Snd[sound]();
}

/** Particles of a recipe; `y` is the absolute height. */
function playParticles(r: FxRecipe, x: number, y: number, z: number, size: number): void {
  if (r.blood) fxBlood(x, y + r.blood[0], z, r.blood[1], r.blood[2]);
  if (r.sparks) fxSparks(x, y + r.sparks[0], z, r.sparks[1], r.sparks[2]);
  if (r.dust) fxDust(x, z, r.dust[0], r.dust[1], r.dust[2], r.dust[3]);
  if (r.embers) fxEmbers(x, z, Math.round(r.embers[0] * size), r.embers[1] * size);
}

/** Debris, rubble heap, shock ring, flash and crack of a recipe. */
function playShapes(r: FxRecipe, x: number, y: number, z: number, size: number): void {
  if (r.debris) fxDebris(x, z, r.debris[0], r.debris[1], r.debris[2]);
  if (r.rubble) fxRubble(x, z, r.rubble * size);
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
