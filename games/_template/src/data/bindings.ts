// Input bindings: each action's keyboard, mouse and touch triggers in one place.
import type { Bindings } from '@wc3dev/input';

export const BINDINGS = {
  move: ['mouse:left:press', 'mouse:left:drag', 'touch:press', 'touch:drag'],
  start: ['key:Enter', 'key:Space'],
} as const satisfies Bindings;
