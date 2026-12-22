// Caldera combat and rig data. Spells use the same local coordinates and clip phases in the field and the lab.
import { t } from '../i18n/t.ts';

export const CALDERA = 'caldera';
export const FLAME_AURA = { name: t`火焰光环`, radius: 6, interval: 1, flat: 10, fraction: 0.003 } as const;
export type AuraTarget = {
  enemy: boolean;
  boss: boolean;
  health: number;
  maxHealth: number;
  exposure: number;
};

export function inFlameAura(victim: AuraTarget, distanceSq: number): boolean {
  return victim.enemy && !victim.boss && victim.health > 0 && distanceSq <= FLAME_AURA.radius ** 2;
}

// Resolve a whole contact interval at once. Leaving the fire clears partial ticks but never heals the damage.
export function burnInAura(victim: AuraTarget, distanceSq: number, seconds: number): number {
  const { interval, flat, fraction } = FLAME_AURA;
  if (!inFlameAura(victim, distanceSq)) {
    victim.exposure = 0;
    return 0;
  }
  victim.exposure += seconds;
  const ticks = Math.floor((victim.exposure + 1e-9) / interval);
  if (!ticks) return 0;
  const damage = Math.min(victim.health, ticks * (flat + victim.maxHealth * fraction));
  victim.health -= damage;
  victim.exposure = victim.health ? Math.max(0, victim.exposure - ticks * interval) : 0;
  return damage;
}
export const SPELLS = {
  Fissure: t`裂地重击`,
  Barrage: t`陨火齐落`,
  Eruption: t`熔核爆发`,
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
export const RIFT = { x: -0.18, z: 0.27, halfWidth: 0.245, length: 1.29, start: 0.46, travel: 0.072 };
/** Three great stones called into the sky and pressed down almost together. */
export const BOLIDE = { first: 0.513, delay: 0.009, warning: 0.4, fall: 0.044, radius: 0.36 };
export const NOVA = { start: 0.43, travel: 0.068, radius: 1.54 };
export const CALDERA_DAMAGE = { Fissure: 85, Barrage: 60, Eruption: 75 };
/** What a hit leaves besides damage: seconds stunned by the stones, metres thrown outwards by the great cast. */
export const CALDERA_BLOW = { stun: 1.5, knock: 3.5 };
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

// One of each can be deployed, including the time in training.
const molten = {
  atkType: 'siege',
  armorType: 'heavy',
  tint: [1, 1, 1],
  melee: true,
  wood: 0,
  sight: 18,
} as const;
export const MOUNTAIN_LORD = {
  ...molten,
  name: t`焚山之主`,
  gold: 800,
  pop: 8,
  hp: 6000,
  armor: 6,
  dmg: 81,
  range: 5.8,
  rate: 2.16,
  spd: 2.34,
  bt: 24,
  sc: 7.8,
} as const;
export const MAGMA_ELITE = {
  ...molten,
  name: t`熔岩巨像`,
  gold: 320,
  pop: 4,
  hp: 1800,
  armor: 4,
  dmg: 56,
  range: 3.1,
  rate: 1.91,
  spd: 2.4,
  bt: 14,
  sc: 4.22,
} as const;
export const VOLLEY: readonly Spell[] = ['Fissure', 'Barrage', 'Eruption'];
export const CAST_TIME = { Fissure: 3.49, Barrage: 4.6, Eruption: 3.84 };
export const FURNACE = { stride: 0.58, eliteStride: 0.764, recover: 3.2, contact: 0.56, arena: 13, reach: 10.8 };

export const GIANT_WINDUP = { caldera: FURNACE.contact, colossus: FURNACE.contact };
