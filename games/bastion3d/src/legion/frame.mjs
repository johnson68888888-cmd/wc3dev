// Horde combat • frame

import { borrowFirelight } from '../fire/flames.ts';
import { jailIron } from './chains.mjs';
import { solarFloor } from './eclipse-floor.mjs';
import { resetEclipse } from './eclipse-sky.mjs';
import { fx, setupBattle, sheets } from './oak-fx.mjs';
import { resetPrison, silkPool } from './silk-surface.mjs';
import { active } from './stage.mjs';
import { endStamps } from './stamps.mjs';
import { rupture, soulOrb } from './wyrm-core.mjs';
import { resetAbyss } from './wyrm-rift.mjs';
import { looseSouls, soulActors, summonSouls } from './wyrm-souls.mjs';

const rites = [];
/** A boss's stage draws with the frame's effects even while no boss is in the field. */
export function stageRite(draw, x, z, souls) {
  rites.push({ draw, x, z, souls });
}

function hideAll() {
  resetEclipse();
  resetAbyss();
  resetPrison();
  if (solarFloor) solarFloor.visible = false;
  if (silkPool) silkPool.mesh.visible = false;
  if (soulOrb) soulOrb.visible = false;
  if (rupture) rupture.visible = false;
  for (const s of soulActors) s.model.visible = false;
  for (const s of looseSouls) s.model.visible = false;
}
function rest() {
  if (!fx) return;
  fx.group.visible = false;
}

// Start once per visible frame, reset even when the final caster leaves the camera.
function beginHostFrame(list, time, x, z) {
  hideAll();
  active.length = 0;
  if (!list.length && !rites.length) return rest();
  active.push(...list);
  setupBattle();
  if (rites.some((r) => r.souls) || list.some((a) => a.id === 'F06')) void summonSouls();
  fx.group.visible = true;
  if (jailIron) jailIron.count = 0;
  fx.ground.field.clear();
  if (list.length) fx.begin(time, 0, x, z);
  else fx.begin(time, 0, rites[0].x, rites[0].z);
}

function endHostFrame() {
  if (active.length || rites.length) {
    for (const r of rites) r.draw();
    rites.length = 0;
    fx.end();
    sheets.end();
    endStamps();
    // lights of its own would change the scene's light set, and every lit shader would compile again
    fx.lights.filter((l) => l.intensity > 0).forEach(borrowFirelight);
  }
}

export { beginHostFrame, endHostFrame };
