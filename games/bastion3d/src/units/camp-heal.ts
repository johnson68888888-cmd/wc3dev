// Camp healing: wounded non-hero soldiers resting near a lit building (brazier, command centre, burning one) regain hp
// slowly, unless a zombie is close. Stateless: derived from the buildings and the zombies each step.
import { BLD } from '../buildings/buildings.ts';
import { bLit } from '../buildings/detect.ts';
import { HEAL } from '../data/camp-heal.ts';
import { SOL, type Soldier } from './units.ts';
import { zNearest } from './z-nearest.ts';

const R2 = HEAL.r * HEAL.r;

const nearLit = (x: number, z: number): boolean => {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b?.alive) continue;
    const dx = b.x - x;
    const dz = b.z - z;
    if (dx * dx + dz * dz <= R2 && bLit(b)) return true;
  }
  return false;
};

/** Hp per s soldier s regains by the camp now while wounded: HEAL.hps near a lit building out of combat, else 0. */
export const campHps = (s: Soldier): number =>
  !s.def.hero && nearLit(s.x, s.z) && zNearest(s.x, s.z, HEAL.calm, s.f) < 0 ? HEAL.hps : 0;

/** Heals every living wounded non-hero soldier by HEAL.hps × dt (up to max) near a lit building and out of combat. */
export function campHealStep(dt: number): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k] as Soldier;
    if (!s.alive || s.dying || s.def.hero || s.hp >= s.def.hp) continue;
    const hps = campHps(s);
    if (hps) s.hp = Math.min(s.def.hp, s.hp + hps * dt);
  }
}
