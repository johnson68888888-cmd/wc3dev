// Where the three casts strike, in metres round the mountain lord, and what they leave in the ground's heat.
import { BOLIDE, CAST_TIME, landing, MOUNTAIN_LORD, NOVA, RIFT, type Spell, TARGETS } from '../data/caldera.ts';
import { BEAT } from '../data/caldera-beat.ts';
import { dice } from '../fx/cards.ts';
import type { CalderaFire } from './caldera-fire.ts';

const S = MOUNTAIN_LORD.sc;
export const RIFT_AREA = { x: RIFT.x * S, z: RIFT.z * S, half: RIFT.halfWidth * S, long: RIFT.length * S };
export const CRATER_REACH = BOLIDE.radius * S;
export const BLAST_REACH = NOVA.radius * S;

function burnRift(f: CalderaFire, phase: number): void {
  const reach = Math.min(1, (phase - RIFT.start) / RIFT.travel);
  if (reach <= 0 || phase > 0.84) return;
  for (let i = 0; i <= 28 * reach; i++) {
    const p = f.at(RIFT_AREA.x + (dice(i, 81) - 0.5) * 0.5, RIFT_AREA.z + (RIFT_AREA.long * i) / 28);
    f.field.ring(p.x, p.z, 0, RIFT_AREA.half * 0.92, 0.46, 0, 0.5);
    f.field.ring(p.x, p.z, 0, 0.5 + 0.35 * dice(i, 82), 0.9, 1, 0.6);
  }
}

/** What the cast does to the ground between two ages (s). */
export function burnCast(f: CalderaFire, spell: Spell, from: number, to: number): void {
  const { field } = f;
  const length = CAST_TIME[spell];
  if (spell === 'Fissure') {
    burnRift(f, to / length);
  } else if (spell === 'Barrage') {
    for (let i = 0; i < TARGETS.length; i++) {
      const hit = landing(i) * length;
      if (to < hit || from > hit + 0.5) continue;
      const p = f.at(TARGETS[i].x * S, TARGETS[i].z * S);
      field.ring(p.x, p.z, 0, CRATER_REACH, 0.95, 0, 0.8);
      field.ring(p.x, p.z, 0, CRATER_REACH * 0.5, 1, 1, 0.8);
    }
  } else {
    if (to < BEAT.burst || from > BEAT.rim + 0.25) return;
    const r = BLAST_REACH * Math.min(1, (to - BEAT.burst) / (BEAT.rim - BEAT.burst));
    const p = f.at(0, 0);
    field.ring(p.x, p.z, 0, r, 1, 0.5, 0.5);
  }
}
