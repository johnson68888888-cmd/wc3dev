// Gesture vocabulary: trigger names, the Gesture object handlers read, recognizer options and interface.

export type MouseButton = 'left' | 'middle' | 'right';
/** `Alt+press` etc.: the gesture with Alt held; it replaces the plain trigger of that gesture when bound. */
export type MouseTrigger = `mouse:${MouseButton}:${'' | 'Alt+'}${'press' | 'tap' | 'drag'}`;
export type GestureTrigger = MouseTrigger;
/** `key:<KeyboardEvent.code>`; `key:Ctrl+<code>` fires with Ctrl (or ⌘) held instead of the plain one. */
export type KeyTrigger = `key:${string}`;
/** Anything an action can be bound to: a pointer gesture, a key or the wheel. */
export type Trigger = GestureTrigger | KeyTrigger | 'wheel';
export type Phase = 'once' | 'start' | 'move' | 'end';

/** One reused object per recognizer: read it inside the handler, don't keep it. */
export interface Gesture {
  trigger: Trigger;
  phase: Phase;
  /** Current point. */
  x: number;
  y: number;
  /** Point of the previous event of this gesture (drag), for incremental moves. */
  px: number;
  py: number;
  /** Where the pointer went down. */
  x0: number;
  y0: number;
  /** Wheel: vertical delta in pixels. */
  wheel: number;
  shift: boolean;
  alt: boolean;
  /** Tap: 1, or 2, 3 … for quick repeats at the same spot (double click); 1 for everything else. */
  taps: number;
  /** Ignore the rest of this pointer's gesture (e.g. a press that already placed a building). */
  stop(): void;
}

export interface GestureOptions {
  /** Movement in CSS px before a press turns into a drag. */
  tapPx: number;
  /** Most time from one click's press to the next one's for them to count as a double click. */
  doubleTapMs: number;
}
export const GESTURE_DEFAULTS: GestureOptions = {
  tapPx: 6,
  doubleTapMs: 350,
};

export interface Recognizer {
  down(id: number, button: number, x: number, y: number, t: number, shift: boolean, alt?: boolean): void;
  move(id: number, x: number, y: number, shift: boolean, alt?: boolean): void;
  up(id: number, x: number, y: number, shift: boolean, alt?: boolean): void;
  /** Pointer lost (pointercancel, blur): end the gesture without a tap. */
  cancel(id: number): void;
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
    wheel: 0,
    shift: false,
    alt: false,
    taps: 1,
    stop() {},
  };
}
