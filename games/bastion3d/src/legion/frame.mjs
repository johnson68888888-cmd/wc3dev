// Horde combat • frame

import { jailIron } from './chains.mjs';
import { solarFloor } from './eclipse-floor.mjs';
import { resetEclipse } from './eclipse-sky.mjs';
import { fx, setupBattle, sheets } from './oak-fx.mjs';
import { resetPrison, silkPool } from './silk-surface.mjs';
import { active } from './stage.mjs';
import { rupture, soulOrb } from './wyrm-core.mjs';
import { resetAbyss } from './wyrm-rift.mjs';
import { looseSouls, soulActors, summonSouls } from './wyrm-souls.mjs';

// Start once per visible frame, reset even when the final caster leaves the camera.
function beginHostFrame(list, time, x, z) {
  resetEclipse();
  resetAbyss();
  resetPrison();
  if (solarFloor) solarFloor.visible = false;
  if (silkPool) silkPool.mesh.visible = false;
  if (soulOrb) soulOrb.visible = false;
  if (rupture) rupture.visible = false;
  for (const s of soulActors) s.model.visible = false;
  for (const s of looseSouls) s.model.visible = false;
  active.length = 0;
  if (!list.length) {
    if (fx) {
      fx.group.visible = false;
      for (const l of fx.lights) l.intensity = 0;
    }
    return;
  }
  active.push(...list);
  setupBattle();
  if (list.some((a) => a.id === 'F06')) void summonSouls();
  fx.group.visible = true;
  if (jailIron) jailIron.count = 0;
  fx.ground.field.clear();
  fx.begin(time, 0, x, z);
}

function endHostFrame() {
  if (active.length) {
    fx.end();
    sheets.end();
  }
}

export { beginHostFrame, endHostFrame };
