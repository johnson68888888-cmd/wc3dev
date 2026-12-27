// Shared view data. Reading a distance for model detail does not install DOM input handlers.
import { CAMERA } from '../data/view.ts';

export const CAM = {
  tx: 0,
  tz: CAMERA.menuZ as number,
  dist: CAMERA.menuDist as number,
  tdist: CAMERA.menuDist as number,
  yaw: CAMERA.startYaw as number,
  tyaw: CAMERA.startYaw as number,
  orbit: true,
  /** Identical frusta for two passes over a paused frame, including long-running spell shakes. */
  steady: false,
  /** Middle-button rotation in progress (no edge panning). */
  rotating: false,
  /** Debug close-up pose overriding the camera (`__view`, `__dbg.CAM.fix`). */
  fix: null as { pos: [number, number, number]; at: [number, number, number] } | null,
};
