// @wc3dev/input public API: Pointer Events gestures + keyboard through one action map.
export type { Bindings } from './bindings.ts';
export { keyLabel } from './bindings.ts';
export type { Handlers, Input, InputOptions, PointerState } from './input.ts';
export { captureKey, createInput, interceptKeys } from './input.ts';
export type { LockOptions } from './pointer-lock.ts';
export { isForwarded } from './pointer-lock.ts';
export type {
  Device,
  Gesture,
  GestureOptions,
  GestureTrigger,
  KeyTrigger,
  Phase,
  Recognizer,
  Trigger,
} from './triggers.ts';
