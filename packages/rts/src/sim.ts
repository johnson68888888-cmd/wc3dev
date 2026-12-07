// Sim entry of @wc3dev/rts (no three / DOM): grid pathfinding, cell shapes, unit orders.
export { createFlowField, type FlowField, type FlowRules } from './flow-field.ts';
export { createGridAStar, type GridAStar } from './grid-astar.ts';
export { createGridRegions, type GridRegions, labelPatches, type Patches } from './grid-regions.ts';
export { each4, eachDiscCell, line4, some4, someAround } from './grid-shapes.ts';
export { DIRS4, type GridRules, nearestOpen } from './grid8.ts';
export {
  type HaltOrder,
  newOrder,
  ORDER_RULES,
  type OrderKind,
  type OrderRule,
  orderArrived,
  orderLostTarget,
  POINT_ORDERS,
  type PointOrder,
  setOrder,
  setTarget,
  type UnitOrder,
} from './orders.ts';
