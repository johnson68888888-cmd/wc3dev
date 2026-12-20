// Normalised to the height of the review rig. Phase and distance are shared by animation, prop hits and VFX.
export const CALDERA = 'caldera';
export const SPELLS = {
  Fissure: '裂地重击',
  Barrage: '陨火齐落',
  Eruption: '熔核爆发',
};
export type Spell = keyof typeof SPELLS;
export function isSpell(name: string): name is Spell {
  return Object.hasOwn(SPELLS, name);
}

export const TARGETS = [
  { x: -0.66, z: 0.76 },
  { x: 0.01, z: 1.09 },
  { x: 0.77, z: 1.11 },
];
export const RIFT = { x: -0.18, z: 0.27, halfWidth: 0.245, length: 1.29, start: 0.46, travel: 0.23 };
export const BOLIDE = { first: 0.48, delay: 0.128, warning: 0.32, fall: 0.211, radius: 0.255 };
export const NOVA = { start: 0.43, travel: 0.34, radius: 1.54 };
export const CALDERA_DAMAGE = { Fissure: 85, Barrage: 60, Eruption: 75 };
export const landing = (index: number): number => BOLIDE.first + index * BOLIDE.delay;

// Recompute from time instead of incrementing counters. Loops, skipped frames and dragging backwards agree.
export function strikeAt(spell: Spell, x: number, z: number): number {
  if (spell === 'Fissure') {
    const d = (z - RIFT.z) / RIFT.length;
    if (Math.abs(x - RIFT.x) <= RIFT.halfWidth && d >= 0 && d <= 1) return RIFT.start + RIFT.travel * d;
  } else if (spell === 'Barrage') {
    for (let i = 0; i < TARGETS.length; i++) {
      const p = TARGETS[i];
      if (Math.hypot(p.x - x, p.z - z) <= BOLIDE.radius) return landing(i);
    }
  } else {
    const d = Math.hypot(x, z) / NOVA.radius;
    if (d <= 1) return NOVA.start + NOVA.travel * d;
  }
  return Number.POSITIVE_INFINITY;
}
