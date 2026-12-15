// Shared idle test for quick selection and the deputy's return timer.
import type { Soldier } from './units.ts';

/** At rest after its last order, with no target or next order. */
export const soldierIdle = (s: Soldier): boolean =>
  s.alive && !s.dying && s.order.kind === 'stop' && s.tid === -1 && !s.path && !s.qn;
