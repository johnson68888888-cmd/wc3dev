// Mouse cursor per situation: what is under the pointer + the input mode -> one of six cursors (SVG data URIs,
// defined here); the DOM is written only when the state changes. Per-frame glue: `cursorUpdate` in controls.ts.

export type CursorState = 'default' | 'select' | 'attack' | 'pickup' | 'target' | 'invalid';
/** Under the pointer: an own soldier / building, an enemy (with soldiers selected), an item the hero can take. */
export type CursorHit = 'none' | 'own' | 'enemy' | 'drop';
/** Input mode: a building being placed (spot ok or blocked), an order / skill waiting for its target (point ok or out
 *  of range), else normal. */
export type CursorMode = 'normal' | 'place' | 'placeBlocked' | 'aim' | 'aimBlocked';

export function cursorFor(hit: CursorHit, mode: CursorMode): CursorState {
  if (mode === 'placeBlocked' || mode === 'aimBlocked') return 'invalid';
  if (mode === 'aim') return 'target';
  if (mode === 'place') return 'default';
  if (hit === 'own') return 'select';
  if (hit === 'enemy') return 'attack';
  if (hit === 'drop') return 'pickup';
  return 'default';
}

const SIZE = 32;
const C = SIZE / 2;
const SVG_ATTRS = `xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"`;
const svg = (body: string): string =>
  `<svg ${SVG_ATTRS} fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
/** Dark outline under a coloured stroke, so the cursor reads on any ground. */
const ring = (inner: string, color: string): string =>
  `<g stroke="#140c08" stroke-width="5">${inner}</g><g stroke="${color}" stroke-width="2.5">${inner}</g>`;
const cross = (r0: number, r1: number): string =>
  `<path d="M${C} ${C - r1}V${C - r0}M${C} ${C + r0}V${C + r1}M${C - r1} ${C}H${C - r0}M${C + r0} ${C}H${C + r1}"/>`;

const RED = '#e5483a';
const ART: Record<Exclude<CursorState, 'default'>, string> = {
  select: ring(`<path d="M6 12V6h6M20 6h6v6M26 20v6h-6M12 26H6v-6"/>`, '#7fd35a'),
  attack: ring(`<circle cx="${C}" cy="${C}" r="8"/>${cross(4, 13)}`, RED),
  pickup: ring(`<path d="M${C} 5 26 ${C} ${C} 27 6 ${C}Z"/>`, '#f0c040'),
  target: ring(`<circle cx="${C}" cy="${C}" r="9"/>${cross(0, 4)}`, '#f2d27a'),
  invalid: ring(`<circle cx="${C}" cy="${C}" r="10"/><path d="M9 9 23 23"/>`, RED),
};
const image = (art: string): string => `url("data:image/svg+xml,${encodeURIComponent(svg(art))}")`;

/** CSS image per state ('none' for the default arrow); the hotspot is the middle of the 32 px image. */
export const CURSOR_IMG: Readonly<Record<CursorState, string>> = {
  default: 'none',
  select: image(ART.select),
  attack: image(ART.attack),
  pickup: image(ART.pickup),
  target: image(ART.target),
  invalid: image(ART.invalid),
};
/** CSS `cursor` value per state; '' keeps the default arrow. */
export const cursorValue = (s: CursorState): string => (s === 'default' ? '' : `${CURSOR_IMG[s]} ${C} ${C}, auto`);

/** Calls `apply` only when the state differs from the last one applied (starts at 'default'). */
export function createCursorSink(apply: (s: CursorState) => void): (s: CursorState) => void {
  let cur: CursorState = 'default';
  return (s) => {
    if (s === cur) return;
    cur = s;
    apply(s);
  };
}

/** The canvas shows the cursor; while the pointer is locked the drawn #vcursor does (style/base.css reads data-cur). */
export const cursorApply = createCursorSink((s) => {
  const canvas = document.getElementById('c');
  const vc = document.getElementById('vcursor');
  if (canvas) canvas.style.cursor = cursorValue(s);
  if (!vc) return;
  vc.dataset.cur = s;
  vc.style.setProperty('--cur', CURSOR_IMG[s]);
});
