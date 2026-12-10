// Default action map: each action's keyboard, mouse and touch triggers (handlers: controls.ts, rebinding: keymap.ts).
import type { Bindings, KeyTrigger } from '@wc3dev/input';

const SHIFT = ['key:ShiftLeft', 'key:ShiftRight'] as const satisfies KeyTrigger[];
const digits = (mod: '' | 'Ctrl+'): KeyTrigger[] =>
  [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `key:${mod}Digit${n}` as const);

export const BINDING_DEFAULTS = {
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
  camUp: ['key:ArrowUp'],
  camDown: ['key:ArrowDown'],
  camLeft: ['key:ArrowLeft'],
  camRight: ['key:ArrowRight'],
  camRotLeft: ['key:KeyC'],
  camRotRight: ['key:KeyV'],
  /** Held while placing: keep placing after a building is put down. */
  multi: SHIFT,
  /** Held while giving an order (WC3 Shift): it goes after each soldier's queued orders instead of replacing them. */
  queueMod: SHIFT,
  /** Held: names of the items on the ground (WC3 Alt). */
  names: ['key:AltLeft', 'key:AltRight'],
  // commands; the build menu key opens the menu, then the nth build key builds BUILD_ORDER[n] (the build handler
  // runs before the group handler, which ignores the digits while the menu is open or a building is being placed)
  buildMenu: ['key:KeyB'],
  build: [
    'key:Digit1',
    'key:Digit2',
    'key:Digit3',
    'key:Digit4',
    'key:Digit5',
    'key:Digit6',
    'key:Digit7',
    'key:Digit8',
    'key:Digit9',
    'key:Digit0',
    'key:BracketLeft',
    'key:BracketRight',
    'key:Backslash',
    'key:Semicolon',
    'key:Quote',
  ],
  /** The nth key recalls control group n (Shift: the selection joins it; twice quickly: the camera jumps there). */
  group: digits(''),
  /** Stores the selection as group n. Browsers keep Ctrl+1–8 for tabs, so Shift+digit is the everyday way. */
  groupSet: digits('Ctrl+'),
  // unit orders (WC3): move / attack / patrol wait for a target click, stop / hold act at once
  move: ['key:KeyM'],
  attack: ['key:KeyA'],
  stop: ['key:KeyS'],
  hold: ['key:KeyH'],
  patrol: ['key:KeyP'],
  cancel: ['key:Escape'],
  demolish: ['key:Delete', 'key:Backspace'],
  train: ['key:KeyZ', 'key:KeyX', 'key:KeyG', 'key:KeyY'],
  repair: ['key:KeyT'],
  upgrade: ['key:KeyU'],
  callWave: ['key:KeyN'],
  pause: ['key:Backquote', 'key:Pause'],
  speedUp: ['key:Equal', 'key:NumpadAdd'],
  speedDown: ['key:Minus', 'key:NumpadSubtract'],
  quickSave: ['key:KeyK'],
  quickLoad: ['key:KeyL'],
  home: ['key:Space'],
  /** Message log panel (the last HUD.msgLogMax messages). */
  msgLog: ['key:Enter'],
  focusSelection: ['key:KeyF'],
  /** WC3 quick select: the hero (F1; twice: camera goes there), every soldier (F2 / Ctrl+A), the next idle one. */
  selectHero: ['key:F1'],
  selectArmy: ['key:F2', 'key:Ctrl+KeyA'],
  selectIdle: ['key:Period'],
  /** Camera bookmarks: F5–F8 go back to the stored view, Shift+F5–F8 store it (session only). */
  camRecall: ['key:F5', 'key:F6', 'key:F7', 'key:F8'],
  /** Next kind of the selection as the active subgroup (Shift: previous); Tab only fires with the game focused. */
  subgroup: ['key:Tab'],
  /** hero skill slots, the hero kind's skills in order (data/hero.ts HEROES): cast (point skills wait for a target
   *  click), or learn while the learn page is open; Q / W / E / D for normal skills and R for the ultimate */
  skill: ['key:KeyQ', 'key:KeyW', 'key:KeyE', 'key:KeyD', 'key:KeyR'],
  learnMenu: ['key:KeyO'],
  /** carried item slots 0–5 (data/hero.ts slots), WC3's numpad layout: 7 8 / 4 5 / 1 2; each uses its item */
  item: ['key:Numpad7', 'key:Numpad8', 'key:Numpad4', 'key:Numpad5', 'key:Numpad1', 'key:Numpad2'],
} as const satisfies Bindings;

export const MINIMAP_BINDINGS = {
  look: ['mouse:left:press', 'mouse:left:drag', 'touch:press', 'touch:drag'],
  order: ['mouse:right:press', 'touch:longpress'],
  /** player signal: Alt+click / double long press; replaces look and order for that gesture */
  ping: ['mouse:left:Alt+press', 'touch:doublelongpress'],
} as const satisfies Bindings;
