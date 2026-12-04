// Action map: every action's keyboard, mouse and touch triggers in one table (handlers in controls.ts).
import type { Bindings } from '@wc3dev/input';

export const BINDINGS = {
  // map pointer
  point: ['mouse:left:press', 'touch:press'],
  select: ['mouse:left:tap', 'touch:tap'],
  boxSelect: ['mouse:left:drag'],
  order: ['mouse:right:press', 'touch:longpress'],
  pan: ['touch:drag'],
  pinch: ['touch:pinch'],
  rotate: ['mouse:middle:drag'],
  zoom: ['wheel'],
  // camera, held
  camUp: ['key:KeyW', 'key:ArrowUp'],
  camDown: ['key:KeyS', 'key:ArrowDown'],
  camLeft: ['key:KeyA', 'key:ArrowLeft'],
  camRight: ['key:KeyD', 'key:ArrowRight'],
  camRotLeft: ['key:KeyQ'],
  camRotRight: ['key:KeyE'],
  /** Held while placing: keep placing after a building is put down. */
  multi: ['key:ShiftLeft', 'key:ShiftRight'],
  // commands; build: Digit<n> builds BUILD_ORDER[n - 1]
  build: ['key:Digit1', 'key:Digit2', 'key:Digit3', 'key:Digit4', 'key:Digit5', 'key:Digit6', 'key:Digit7'],
  cancel: ['key:Escape'],
  demolish: ['key:Delete', 'key:Backspace'],
  trainRanger: ['key:KeyZ'],
  trainSniper: ['key:KeyX'],
  repair: ['key:KeyR'],
  upgrade: ['key:KeyU'],
  callWave: ['key:KeyN'],
  pause: ['key:KeyP'],
  quickSave: ['key:KeyK'],
  quickLoad: ['key:KeyL'],
  home: ['key:Space'],
  focusSelection: ['key:KeyF'],
} as const satisfies Bindings;

export const MINIMAP_BINDINGS = {
  look: ['mouse:left:press', 'mouse:left:drag', 'touch:press', 'touch:drag'],
  order: ['mouse:right:press', 'touch:longpress'],
} as const satisfies Bindings;
