// Manual control, scope changes and the end-of-step idle check. Scan only player takeovers, never the whole map.
import { BLD, type Building } from '../buildings/buildings.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId, SoldierId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { uHalt } from '../units/unit-orders.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { controlBusy, inControlScope, playerDeputy, returnSeconds, takeControl } from './control-state.ts';

export interface ControlCmd {
  t: 'ctl';
  ids: { buildings?: BuildingId[]; units?: SoldierId[] } | 'all';
  ai: boolean;
}

/** The switch changes owners without cancelling any orders. */
export function syncControl(): void {
  playerDeputy().held.length = 0;
  for (const b of BLD) b.ai = b.alive && inControlScope(b.f, true);
  for (const s of SOL) s.ai = s.alive && inControlScope(s.f, false);
}

export function controlCheck({ ids, ai }: ControlCmd): string {
  if (!playerDeputy().on || (ids === 'all' && !ai)) return why('noControl');
  if (ids === 'all') return '';
  if (!ids.buildings?.length && !ids.units?.length) return why('noControl');
  if (ids.buildings?.some((id) => !BLD[id]?.alive || !inControlScope(BLD[id].f, true))) return why('noControl');
  for (const id of ids.units ?? []) {
    const s = SOL.find((u) => u.id === id);
    if (!s?.alive || !inControlScope(s.f, false)) return why('noControl');
  }
  return '';
}

function setOwner(o: Building | Soldier, ai: boolean): void {
  if (ai) o.ai = true;
  else takeControl(o);
}

export function controlApply({ ids, ai }: ControlCmd): void {
  if (ids === 'all') {
    syncControl();
    return;
  }
  for (const id of ids.buildings ?? []) setOwner(BLD[id], ai);
  if (ids.units?.length) {
    const units = SOL.filter((s) => ids.units?.includes(s.id));
    if (!ai) uHalt(units, 'stop');
    for (const s of units) setOwner(s, ai);
  }
  if (ai) pruneReturned();
}

type Timer = ReturnType<typeof playerDeputy>['held'][number];

function target(row: Timer): Building | Soldier | undefined {
  const o = row.slot < 0 ? BLD[row.id] : SOL[row.slot];
  return o?.alive && o.id === row.id && !o.ai && o.f === HUMAN ? o : undefined;
}

function pruneReturned(): void {
  const held = playerDeputy().held;
  let n = 0;
  for (const row of held) if (target(row)) held[n++] = row;
  held.length = n;
}

function idleDelay(o: Building | Soldier, row: Timer): number {
  if (row.repairOnly && 'rep' in o) return o.rep > 0 ? -1 : 0;
  if (controlBusy(o)) return -1;
  return returnSeconds('slot' in o ? (o.def.hero ? 'hero' : 'soldier') : 'building');
}

export function controlStep(hz: number): void {
  const held = playerDeputy().held;
  if (!held.length) return;
  let n = 0;
  for (let i = 0; i < held.length; i++) {
    const row = held[i];
    const o = target(row);
    if (!o) continue;
    const delay = idleDelay(o, row);
    if (delay < 0) row.since = -1;
    else {
      if (row.since < 0) row.since = G.step;
      if (G.step - row.since >= delay * hz) {
        o.ai = true;
        continue;
      }
    }
    held[n++] = row;
  }
  held.length = n;
}
