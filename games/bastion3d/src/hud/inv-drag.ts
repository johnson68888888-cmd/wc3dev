// Inventory drag and drop (mouse and touch): slot → slot moves, off the HUD onto the ground drops, onto the command
// card (the shop panel) sells; Escape or a right click cancels. The icon follows the pointer while dragging.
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

/** Classifies the element under the pointer. */
function hitOf(el: Element | null): DragHit {
  const slot = el?.closest<HTMLElement>('#inv [data-slot]');
  if (slot) return { kind: 'slot', slot: Number(slot.dataset.slot) };
  if (el?.closest('#card')) return { kind: 'shop' };
  if (el?.id === 'c') return { kind: 'ground' };
  return { kind: 'hud' };
}

/** Pointer travel (px) before a press on a slot becomes a drag; below it the click still uses the item. */
const DRAG_PX = 6;

type Drag = {
  cancelled: boolean;
  h: DragHandlers;
  from: number;
  x: number;
  y: number;
  ghost: HTMLElement | null;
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

function moveGhost(g: HTMLElement, e: PointerEvent): void {
  g.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
}

function stop(): void {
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
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_PX) return;
    const g = drag.src.cloneNode(true) as HTMLElement;
    g.removeAttribute('data-slot');
    g.classList.add('inv-ghost');
    document.body.append(g);
    drag.ghost = g;
    drag.src.classList.add('dragging');
    drag.h.start();
  }
  moveGhost(drag.ghost, e);
}

/** Pointerup on the captured slot: runs what the release point decides. */
export function slotUp(e: PointerEvent): void {
  if (!drag) return;
  const { from, ghost, h, cancelled } = drag;
  const act = ghost ? dropAction(from, hitOf(document.elementFromPoint(e.clientX, e.clientY)), cancelled) : NONE;
  if (ghost) muteClick();
  stop();
  if (act.kind === 'move') h.move(act.from, act.to);
  else if (act.kind === 'drop') h.drop(act.slot);
  else if (act.kind === 'sell') h.sell(act.slot);
}

/** Pointerdown on an item slot: the slot captures the pointer; a later move past the threshold starts a drag. */
export function slotDown(e: PointerEvent, i: number, h: DragHandlers): void {
  if (e.button !== 0 || e.shiftKey || e.ctrlKey) return;
  stop();
  const src = e.currentTarget as HTMLElement;
  try {
    src.setPointerCapture(e.pointerId);
  } catch {
    return; // pointer already inactive or slot re-rendered: no capture, no drag
  }
  drag = { cancelled: false, h, from: i, x: e.clientX, y: e.clientY, ghost: null, src };
}
