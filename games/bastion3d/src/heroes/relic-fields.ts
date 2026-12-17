// Persistent legendary ground and delayed blade hits. Read by walking zombies only while a field exists.
import { LEGEND } from '../data/legend.ts';
import { SKILL } from '../data/skills.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { heroArea } from './hero-area.ts';
export interface RelicZone {
  kind: 'rift' | 'drake' | 'mirror';
  x: number;
  z: number;
  r: number;
  left: number;
  dmg: number;
}
export function relicZone(kind: RelicZone['kind'], x: number, z: number, r: number, dmg = 0): void {
  const left = kind === 'mirror' ? LEGEND.mirror.delay : LEGEND[kind].dur;
  G.hero.fields.push({ kind, x, z, r, left, dmg });
  if (kind !== 'mirror') EV.emit(E.relic, x, 0, z, r, kind === 'rift' ? 0 : 1);
}
export function fieldSpeed(x: number, z: number, initial: number): number {
  let base = initial;
  const a = G.hero.fields;
  for (let i = 0; i < a.length; i++) {
    const f = a[i];
    if (f.kind === 'mirror') continue;
    const dx = x - f.x;
    const dz = z - f.z;
    if (dx * dx + dz * dz <= f.r * f.r) base = Math.min(base, 1 - LEGEND[f.kind].slow);
  }
  return base;
}
export function fieldStep(dt: number): void {
  const a = G.hero.fields;
  for (let i = a.length - 1; i >= 0; i--) {
    const f = a[i];
    f.left -= dt;
    if (f.left > 0) continue;
    a.splice(i, 1);
    if (f.kind !== 'mirror') continue;
    heroArea(f.x, f.z, f.r, f.dmg, 0, 0, SKILL.windwalk.atkType, 0, -1, true);
    EV.emit(E.relic, f.x, 0, f.z, f.r, 2);
  }
}
