// Building step: construction, repair, tower and mortar fire, deferred flow-field refresh after wall damage.
import { rearm } from '@wc3dev/core';
import { BLD, type Building, constructStep } from './buildings.ts';
import { FLOW } from './grid.ts';
import { G } from './game-state.ts';
import { fireProj } from './projectiles.ts';
import { repairStep } from './repair.ts';
import { Z, zNearest, zNearestExcept } from './zombies.ts';

const ARROW = { spd: 40 };

export function bUpdate(dt: number): void {
  for (const b of BLD) {
    if (!b.alive) continue;
    if (!b.done) {
      constructStep(b, dt);
      continue;
    }
    if (b.rep > 0) repairStep(b, dt);
    if (b.st.range) weaponStep(b, dt);
  }
  if (!FLOW.soft) return;
  FLOW.softT += dt;
  if (FLOW.softT <= 2) return;
  FLOW.softT = 0;
  FLOW.soft = false;
  FLOW.dirty = true;
}

/** Fires at the nearest zombie in range (b.st = stats of the current upgrade level). */
function weaponStep(b: Building, dt: number): void {
  const st = b.st;
  const range = st.range ?? 0;
  const dmg = st.dmg ?? 0;
  b.cd -= dt;
  if (b.cd > 0) return;
  const zi = zNearest(b.x, b.z, range);
  if (zi < 0) {
    b.cd = 0.15;
    return;
  }
  b.cd = rearm(b.cd, st.rate ?? 1, dt);
  if (b.def.key === 'tower') {
    fireProj(b.x, 5.4, b.z, zi, dmg, ARROW);
    if ((st.multi ?? 1) <= 1) return;
    const z2 = zNearestExcept(b.x, b.z, range, zi);
    if (z2 >= 0) fireProj(b.x + 0.3, 5.4, b.z - 0.3, z2, dmg, ARROW);
    return;
  }
  b.aimYaw = Math.atan2(Z.x[zi] - b.x, Z.z[zi] - b.z);
  const shell = { spd: 30, splash: st.splash, scale: 2.4, arc: 1.2 };
  fireProj(b.x + Math.sin(b.aimYaw) * 1.3, 2.1, b.z + Math.cos(b.aimYaw) * 1.3, zi, dmg, shell);
  b.shotT = G.time;
}
