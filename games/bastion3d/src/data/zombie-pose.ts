// Zombie instance cues for the baked clips: hit flinch weight, motion style and burning / stunned posture.
import { ZRANK } from './zombies.ts';

/** The material uses the envelope directly, both skinning paths square it for displacement. */
export function impactWeight(rank: number, age: number, attacking: boolean): number {
  if (age >= 1) return 0;
  const flash = 1 - Math.max(0, age);
  if (!rank || rank === ZRANK.bloat) return flash;
  const cap = rank === ZRANK.elite ? 0.46 : 0.36;
  return cap * (attacking ? 0.68 : 1) * flash * (2 - flash);
}

/** Per-instance zombie motion style packed in CrowdMember.b1 (`aBlend.y`) so every zombie shares one shader. */
export const ZSTYLE = { walker: 0, runner: 1, heavy: 2, bloat: 3, ram: 4 } as const;

/** Signed strength in aBlend.z for both LODs. Positive flails, negative droops. */
export function statusPose(rank: number, burning: boolean, stunned: boolean): number {
  if (!burning && !stunned) return 0;
  const weight = !rank || rank === ZRANK.bloat ? 1 : 0.24;
  return burning ? weight : -weight;
}

/** Hit flinch added on top of any live pose, scaled by the hit flash (aBlend.x, 1 → 0 over ZOMBIE_VIEW.flashT). */
export const ZOMBIE_FLINCH = {
  lean: -0.22,
  headX: -0.35,
  arm: 0.3,
  elbow: -0.25,
  twist: 0.12,
  knee: 0.1,
} as const satisfies Record<string, number>;
