// Gesture vocabulary: trigger names, the Gesture object handlers read, recognizer options and interface.

export type Device = 'mouse' | 'touch';
export type MouseButton = 'left' | 'middle' | 'right';
/** `Alt+press` etc.: the gesture with Alt held; it replaces the plain trigger of that gesture when bound. */
export type MouseTrigger = `mouse:${MouseButton}:${'' | 'Alt+'}${'press' | 'tap' | 'drag'}`;
/** `doublelongpress`: a long press that starts within `doubleTapMs` of the previous long press firing (that one
 *  still fires `longpress`). */
export type TouchTrigger = `touch:${'press' | 'tap' | 'drag' | 'longpress' | 'doublelongpress' | 'pinch'}`;
export type GestureTrigger = MouseTrigger | TouchTrigger;
/** `key:<KeyboardEvent.code>`; `key:Ctrl+<code>` fires with Ctrl (or ⌘) held instead of the plain one. */
export type KeyTrigger = `key:${string}`;
/** Anything an action can be bound to: a pointer gesture, a key or the wheel. */
export type Trigger = GestureTrigger | KeyTrigger | 'wheel';
export type Phase = 'once' | 'start' | 'move' | 'end';

/** One reused object per recognizer: read it inside the handler, don't keep it. */
export interface Gesture {
  trigger: Trigger;
  phase: Phase;
  /** Current point (pinch: midpoint of the two fingers). */
  x: number;
  y: number;
  /** Point of the previous event of this gesture (drag / pinch), for incremental moves. */
  px: number;
  py: number;
  /** Where the pointer went down. */
  x0: number;
  y0: number;
  /** Pinch: distance ratio and signed angle change since the previous pinch event. */
  scale: number;
  rotate: number;
  /** Wheel: vertical delta in pixels. */
  wheel: number;
  shift: boolean;
  alt: boolean;
  /** Tap: 1, or 2, 3 … for quick repeats at the same spot (double click / double tap); 1 for everything else. */
  taps: number;
  /** Touch drag that continues with the finger left over from a pinch. */
  afterPinch: boolean;
  /** Ignore the rest of this pointer's gesture (e.g. a press that already placed a building). */
  stop(): void;
}

export interface GestureOptions {
  /** Movement in CSS px before a press turns into a drag. */
  tapPx: Record<Device, number>;
  longPressMs: number;
  /** Most time from one tap's press to the next one's for them to count as a double tap. */
  doubleTapMs: number;
}
export const GESTURE_DEFAULTS: GestureOptions = {
  tapPx: { mouse: 6, touch: 12 },
  longPressMs: 450,
  doubleTapMs: 350,
};

export interface Recognizer {
  down(
    id: number,
    device: Device,
    button: number,
    x: number,
    y: number,
    t: number,
    shift: boolean,
    alt?: boolean,
  ): void;
  move(id: number, x: number, y: number, shift: boolean, alt?: boolean): void;
  up(id: number, x: number, y: number, shift: boolean, alt?: boolean): void;
  /** Pointer lost (pointercancel, blur): end the gesture without a tap. */
  cancel(id: number): void;
  /** Fires due long presses; call when a timer set for `longPressMs` runs out. */
  tick(t: number): void;
  readonly active: number;
}

/** A blank gesture, for a recognizer or a keyboard source to fill and reuse. */
export function newGesture(): Gesture {
  return {
    trigger: 'wheel',
    phase: 'once',
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    x0: 0,
    y0: 0,
    scale: 1,
    rotate: 0,
    wheel: 0,
    shift: false,
    alt: false,
    taps: 1,
    afterPinch: false,
    stop() {},
  };
}
