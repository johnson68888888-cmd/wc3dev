// Unit orders (WC3-style): what each order lets a unit do on its own, patrol legs, and when an order ends.

/** stop: stand, fire at what comes in range · move: walk there, ignore enemies · attack: attack-move, stop to fight
 *  what comes in range on the way · target: attack one enemy, walking into range · hold: never move, fire in range ·
 *  patrol: attack-move between two points, back and forth. */
export type OrderKind = 'stop' | 'move' | 'attack' | 'target' | 'hold' | 'patrol';

export interface OrderRule {
  /** picks enemies in range on its own */
  acquire: boolean;
  /** walks toward the order point */
  walk: boolean;
  /** ends on its own (point reached, target gone), so an order queued behind it gets its turn */
  ends: boolean;
}

export const ORDER_RULES = {
  stop: { acquire: true, walk: false, ends: false },
  move: { acquire: false, walk: true, ends: true },
  attack: { acquire: true, walk: true, ends: true },
  target: { acquire: false, walk: true, ends: true },
  hold: { acquire: true, walk: false, ends: false },
  patrol: { acquire: true, walk: true, ends: false },
} as const satisfies Record<OrderKind, OrderRule>;

/** Orders given at a ground point. */
export const POINT_ORDERS = ['move', 'attack', 'patrol'] as const satisfies readonly OrderKind[];
export type PointOrder = (typeof POINT_ORDERS)[number];
/** Orders that need no point: the unit stays where it is. */
export type HaltOrder = 'stop' | 'hold';

/** A unit's current order: its point (x, z), the patrol's other end (x2, z2) and the target id (-1: none). */
export interface UnitOrder {
  kind: OrderKind;
  x: number;
  z: number;
  x2: number;
  z2: number;
  target: number;
}

/** A stop order at (x, z). */
export const newOrder = (x: number, z: number): UnitOrder => ({ kind: 'stop', x, z, x2: x, z2: z, target: -1 });

/** Gives order `kind` toward (x, z) to a unit standing at (fromX, fromZ): a patrol runs between the two. */
export function setOrder(o: UnitOrder, kind: OrderKind, x: number, z: number, fromX: number, fromZ: number): void {
  o.kind = kind;
  o.x = x;
  o.z = z;
  o.x2 = fromX;
  o.z2 = fromZ;
  o.target = -1;
}

/** Attack enemy `target` (its id). */
export function setTarget(o: UnitOrder, target: number): void {
  o.kind = 'target';
  o.target = target;
}

/** The unit reached the order point: a patrol turns around (true: walk the next leg), a move or attack-move ends in
 *  stop, the others keep their order. */
export function orderArrived(o: UnitOrder): boolean {
  if (o.kind === 'patrol') {
    [o.x, o.z, o.x2, o.z2] = [o.x2, o.z2, o.x, o.z];
    return true;
  }
  if (o.kind === 'move' || o.kind === 'attack') o.kind = 'stop';
  return false;
}

/** The attacked enemy died or vanished: the unit stops. */
export function orderLostTarget(o: UnitOrder): void {
  if (o.kind !== 'target') return;
  o.kind = 'stop';
  o.target = -1;
}
