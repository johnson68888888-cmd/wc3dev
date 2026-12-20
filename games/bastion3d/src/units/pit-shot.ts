// On a sortie, incendiary crews can deny a pit's remaining stock. A ground shot has no homing target.
import type { Building } from '../buildings/buildings.ts';
import { isMortar } from '../data/frontier.ts';
import { MORTAR, OUTPOST } from '../data/siege.ts';
import { ZOMBIE, ZTYPE } from '../data/zombies.ts';
import { cellIdx, gFire } from '../world/grid.ts';
import { clearLine } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { fireSafe } from './foe-target.ts';
import { launch, P, TK } from './proj-store.ts';
import { fieldRelease, fieldShot } from './release.ts';
import { soldierRange } from './stat-mods.ts';
import type { Soldier } from './units.ts';

export function pitBody(s: Soldier, pit: Building): number {
  if (!s.ai || pit.def.key !== 'pit' || s.cd > 0) return -1;
  if (s.def.key !== 'firebearer' && !isMortar(s.def.key)) return -1;
  const min = isMortar(s.def.key) ? MORTAR.min : 0;
  let best = -1;
  let radius = OUTPOST.aura ** 2;
  const range = soldierRange(s) ** 2;
  for (let i = Z.n - 1; i >= 0; i--) {
    if (Z.state[i] !== ZSTATE.dying || Z.type[i] === ZTYPE.boss || Z.mt[i] > ZOMBIE.corpseT || Z.burn[i] > 0) continue;
    const x = Z.x[i];
    const z = Z.z[i];
    const d = (x - pit.x) ** 2 + (z - pit.z) ** 2;
    if (d > radius || gFire[cellIdx(x, z)]) continue;
    const dist = (x - s.x) ** 2 + (z - s.z) ** 2;
    if (dist < min * min || dist > range || !clearLine(s.x, s.z, x, z, -2) || !fireSafe(s.f, x, z)) continue;
    radius = d;
    best = i;
  }
  return best;
}
export function fireGround(s: Soldier, x: number, z: number, dmg: number): void {
  const i = P.add();
  if (i < 0) return;
  const p = fieldRelease(s);
  P.zi[i] = -1;
  P.tk[i] = TK.gone;
  launch(i, p.x, p.y, p.z, x, z, dmg, s.def.atkType, fieldShot(s.def.key), s.slot, false, s.f);
}
