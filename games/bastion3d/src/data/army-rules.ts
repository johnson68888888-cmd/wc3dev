// Opt-in troop effects. Codes are stable across changes of rank, card level or slot. All times are simulation seconds.
import type { AtkType } from './damage.ts';

/** Limits bound both stacking and work per attack. Skill haste +100% halves a personal cooldown. */
export const TROOP_LIMIT = {
  targets: 12,
  jumps: 6,
  rules: 8,
  stacks: 10,
  radius: 24,
  shield: 1,
  weight: 9,
  haste: 2,
  spd: 1,
  size: 1,
  skillRadius: 1,
  skillHaste: 1,
  tenacity: 0.8,
  slowResist: 0.8,
  leech: 1,
  reflect: 1,
  overheal: 1,
  block: 1,
  blockCut: 1,
  shieldCap: 1,
  reduction: 0.8,
} as const;

/** Only a primary hit that cost the target life can fire hit or kill. Low means crossing the threshold alive. */
export type TroopEvent = 'hit' | 'kill' | 'hurt' | 'low' | 'fatal' | 'block' | 'break' | 'death';
type Damage = {
  /** A flat hit plus a share of the initiating attack (before the first target's mitigation). */
  points?: number;
  share?: number;
  atk?: AtkType;
  radius: number;
  targets: number;
};
export type TroopAction =
  | { type: 'shield'; points: number; seconds: number }
  | { type: 'survive'; seconds: number }
  | { type: 'inherit'; radius: number; dmg: number; seconds: number }
  | { type: 'lion'; points: number }
  | (Damage & { type: 'chain' })
  | (Damage & { type: 'pierce'; halfWidth: number })
  | (Damage & {
      type: 'burst';
      center: 'self' | 'front' | 'victim';
      /** Scale from the bearer's body once, on casting. */
      contact?: boolean;
      push?: number;
      delay?: number;
    });

export interface TroopRule {
  readonly id: number;
  readonly on: TroopEvent;
  readonly action: Readonly<TroopAction>;
  /** Omitted means personal. Shared clocks ignore one soldier's haste. */
  readonly scope?: 'unit' | 'kind' | 'army';
  readonly below?: number;
  readonly every?: number;
  readonly cooldown?: number;
  readonly limit?: number;
  readonly perWave?: number;
}
