// Inventory drag and drop (mouse and touch): hold or drag a slot → another slot moves/equips, onto the 3D ground
// drops directly, onto a 3D shop building or the command card sells; Escape or right click cancels.
import { isForwarded } from '@wc3dev/input';
/** What the pointer is over when released. */
export type DragHit = { kind: 'slot'; slot: number } | { kind: 'shop' } | { kind: 'ground' } | { kind: 'hud' };
export type DropAction =
  | { kind: 'none' }
  | { kind: 'move'; from: number; to: number }
  | { kind: 'drop'; slot: number }
  | { kind: 'sell'; slot: number };

/** What a finished drag does to the game; the HUD passes them in so this file stays DOM-only. */
export type DragHandlers = {
  start: () => void;
  move: (from: number, to: number) => void;
  drop: (slot: number) => void;
  sell: (slot: number) => void;
  /** True when viewport point (x, y) rests over a friendly 3D shop building on the canvas. */
  shopAt?: (x: number, y: number) => boolean;
};

const NONE: DropAction = { kind: 'none' };

/** The action a release does: pure, so the decision is testable without a DOM. */
export function dropAction(from: number, hit: DragHit, cancelled: boolean): DropAction {
  if (cancelled) return NONE;
  switch (hit.kind) {
    case 'slot':
      return hit.slot === from ? NONE : { kind: 'move', from, to: hit.slot };
    case 'ground':
      return { kind: 'drop', slot: from };
    case 'shop':
      return { kind: 'sell', slot: from };
    case 'hud':
      return NONE;
  }
}

/** Classifies the release / hover point (x, y), detecting both the shop card and 3D shop buildings on canvas. */
function hitOf(el: Element | null, x: number, y: number, h?: DragHandlers): DragHit {
  const slot = el?.closest<HTMLElement>('#inv [data-slot]');
  if (slot) return { kind: 'slot', slot: Number(slot.dataset.slot) };
  if (el?.closest('#card')) return { kind: 'shop' };
  if (!el || el.id === 'c' || el.id === 'hud' || el === document.body || el.closest('#loot-names'))
    return h?.shopAt?.(x, y) ? { kind: 'shop' } : { kind: 'ground' };
  return { kind: 'hud' };
}

/** Pointer travel (px) or hold duration (ms) before a press on a slot lifts into a drag. */
const DRAG_PX = 6;
const HOLD_MS = 220;

type Drag = {
  cancelled: boolean;
  h: DragHandlers;
  from: number;
  x: number;
  y: number;
  cx: number;
  cy: number;
  ghost: HTMLElement | null;
  tag: HTMLElement | null;
  holdTimer: number;
  src: HTMLElement;
};
let drag: Drag | null = null;
let swallowClick = false;

/** True once after a drag ended: the click that follows the release must not use the item. */
export function consumeDragClick(): boolean {
  const was = swallowClick;
  swallowClick = false;
  return was;
}

function updateGhost(d: Drag, x: number, y: number): void {
  if (!d.ghost) return;
  d.ghost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  const hit = hitOf(document.elementFromPoint(x, y), x, y, d.h);
  const act = dropAction(d.from, hit, false);
  if (!d.tag) return;
  if (act.kind === 'sell') {
    d.tag.textContent = '出售';
    d.tag.dataset.act = 'sell';
    d.tag.hidden = false;
  } else if (act.kind === 'drop') {
    d.tag.textContent = '丢弃';
    d.tag.dataset.act = 'drop';
    d.tag.hidden = false;
  } else {
    d.tag.hidden = true;
  }
}

function liftGhost(d: Drag, x: number, y: number): void {
  if (d.ghost || d.cancelled) return;
  clearTimeout(d.holdTimer);
  d.holdTimer = 0;
  const g = d.src.cloneNode(true) as HTMLElement;
  g.removeAttribute('data-slot');
  g.querySelector('.hk')?.remove();
  g.classList.add('inv-ghost');
  const tag = document.createElement('span');
  tag.className = 'drag-tag';
  tag.hidden = true;
  g.append(tag);
  document.body.append(g);
  d.ghost = g;
  d.tag = tag;
  d.src.classList.add('dragging');
  d.h.start();
  updateGhost(d, x, y);
}

function stop(): void {
  if (drag?.holdTimer) clearTimeout(drag.holdTimer);
  drag?.ghost?.remove();
  drag?.src.classList.remove('dragging');
  drag = null;
}

/** Swallows the click a release over the source slot would still send. */
function muteClick(): void {
  swallowClick = true;
  setTimeout(() => {
    swallowClick = false;
  });
}

/** Esc, a right click or a lost pointer: put the item back where it was. */
export function cancelDrag(): void {
  if (!drag) return;
  if (drag.holdTimer) clearTimeout(drag.holdTimer);
  drag.holdTimer = 0;
  drag.cancelled = true;
  drag.ghost?.remove();
  drag.src.classList.remove('dragging');
  if (drag.ghost) muteClick();
}

/** An inventory drag is under way (Esc cancels it before anything else). */
export const dragging = (): boolean => drag !== null && !drag.cancelled;

/** Pointermove on the captured slot: starts the drag past the threshold, moves the icon, a second button cancels. */
export function slotMove(e: PointerEvent): void {
  if (!drag || drag.cancelled) return;
  if (e.buttons & 2) {
    cancelDrag();
    return;
  }
  if (!drag.ghost) {
    drag.cx = e.clientX;
    drag.cy = e.clientY;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_PX) return;
    liftGhost(drag, e.clientX, e.clientY);
    return;
  }
  updateGhost(drag, e.clientX, e.clientY);
}

/** Pointerup on the captured slot: runs what the release point decides. */
export function slotUp(e: PointerEvent): void {
  if (!drag) return;
  const { from, ghost, h, cancelled } = drag;
  const hit = ghost ? hitOf(document.elementFromPoint(e.clientX, e.clientY), e.clientX, e.clientY, h) : null;
  const act = hit ? dropAction(from, hit, cancelled) : NONE;
  if (ghost) muteClick();
  stop();
  if (act.kind === 'move') h.move(act.from, act.to);
  else if (act.kind === 'drop') h.drop(act.slot);
  else if (act.kind === 'sell') h.sell(act.slot);
}

/** Pointerdown on an item slot: captures pointer; moving past DRAG_PX or holding HOLD_MS lifts the item. */
export function slotDown(e: PointerEvent, i: number, h: DragHandlers): void {
  if (e.button !== 0 || e.shiftKey || e.ctrlKey) return;
  if (e.pointerType === 'mouse') e.preventDefault?.();
  stop();
  const src = e.currentTarget as HTMLElement;
  // Pointer-lock forwarded events already stay captured on VirtualPointer's pressed element and cannot call
  // setPointerCapture (Chrome throws InvalidStateError on locked pointers).
  if (!isForwarded(e)) {
    try {
      src.setPointerCapture(e.pointerId);
    } catch {
      return; // pointer already inactive or slot re-rendered: no capture, no drag
    }
  }
  const d: Drag = {
    cancelled: false,
    h,
    from: i,
    x: e.clientX,
    y: e.clientY,
    cx: e.clientX,
    cy: e.clientY,
    ghost: null,
    tag: null,
    holdTimer: 0,
    src,
  };
  d.holdTimer = globalThis.setTimeout?.(() => {
    if (drag === d) liftGhost(d, d.cx, d.cy);
  }, HOLD_MS) as unknown as number;
  drag = d;
}
