// An isolated paused match for reviewing both factions with normal game lighting, controls and HUD.
import { PREFS } from '../app/prefs.ts';
import { startGame } from '../app/session.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { garrisonApply, garrisonStep } from '../buildings/garrison.ts';
import { STUDY_CAMP } from '../data/building-study.ts';
import { setSpeed } from '../hud/actions.ts';
import { CAM, camFocus } from '../render/camera.ts';
import { scale } from '../render/render.ts';
import { SOL } from '../units/units.ts';

/** Frame the city and its altar on entry. Allow the player to unpause and explore the real map. */
export async function previewCamp(): Promise<void> {
  PREFS.hints = false;
  scale.pinStep({ ratio: 1, detail: 0 });
  await startGame(1);
  for (const [key, x, z] of STUDY_CAMP) {
    const b = placeBuilding(key, x, z, true);
    b.seen = true;
  }
  for (let i = 0; i < 10; i++) placeBuilding(i < 5 ? 'wall' : 'swall', i - 5, 8, true);
  const city = BLD.find((b) => b.def.key === 'cc');
  if (city) {
    garrisonApply(
      SOL.filter((s) => s.alive && !s.def.hero),
      city,
    );
    garrisonStep(0);
  }
  setSpeed(0);
  camFocus(1.8, 0.6);
  CAM.yaw = CAM.tyaw = 0.15;
  CAM.tdist = CAM.dist = 24;
}
