// World sounds placed by the camera: gain by distance from its look-at point, pan by screen side (UI uses `Snd`).
import { CAM } from './camera.ts';
import { SOUND_SPATIAL } from './data/view.ts';
import { Snd } from './sound.ts';
import { spotAt } from './spot.ts';

/** Plays what `play` starts (Snd calls) as if it came from ground point (x, z). */
export function sndAt(x: number, z: number, play: () => void): void {
  Snd.at(spotAt(x, z, CAM.tx, CAM.tz, CAM.yaw, SOUND_SPATIAL.range), play);
}
