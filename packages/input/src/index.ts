// @wc3dev/input public API: Pointer Events gestures + keyboard through one action map.
export type { Bindings } from './bindings.ts';
export { keyLabel, keyName } from './bindings.ts';
export type {
  Device,
  Gesture,
  GestureOptions,
  GestureTrigger,
  KeyTrigger,
  Phase,
  Recognizer,
  Trigger,
} from './gestures.ts';
export type { Handlers, Input, InputOptions, PointerState } from './input.ts';
export { createInput } from './input.ts';
