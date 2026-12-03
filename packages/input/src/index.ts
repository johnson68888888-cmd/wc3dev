// @wc3dev/input public API: Pointer Events gestures + keyboard through one action map.
export type { Bindings, KeyTrigger, Trigger } from './bindings.ts';
export type { Device, Gesture, GestureOptions, GestureTrigger, Phase, Recognizer } from './gestures.ts';
export { createRecognizer, GESTURE_DEFAULTS } from './gestures.ts';
export type { Handlers, Input, InputOptions, PointerState } from './input.ts';
export { createInput } from './input.ts';
