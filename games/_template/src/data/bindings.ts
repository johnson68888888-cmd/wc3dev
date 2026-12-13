// Input bindings: each action's keyboard and mouse triggers in one place.
import type { Bindings } from '@wc3dev/input';

export const BINDINGS = {
  move: ['mouse:left:press', 'mouse:left:drag'],
  start: ['key:Enter', 'key:Space'],
} as const satisfies Bindings;
