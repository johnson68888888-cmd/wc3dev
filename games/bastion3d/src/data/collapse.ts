// Collapse rule: a destroyed (non-quiet) building crushes zombies and soldiers standing beside it (collapse.ts).
import type { AtkType } from './damage.ts';

export const COLLAPSE: {
  /** damage as a fraction of the building's max hp */
  dmgPerHp: number;
  /** upper bound of one collapse's damage */
  max: number;
  /** damage floor for tiny buildings */
  min: number;
  /** crush radius beyond the footprint half-width, m */
  perCell: number;
  atk: AtkType;
} = { dmgPerHp: 0.12, max: 120, min: 15, perCell: 1.5, atk: 'siege' };
