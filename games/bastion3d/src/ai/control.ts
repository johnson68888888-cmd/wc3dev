// Manual control, scope changes and the end-of-step idle check. Scan only player takeovers, never the whole map.
import { BLD, type Building } from '../buildings/buildings.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId, SoldierId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { uHalt } from '../units/unit-orders.ts';
import { orderedSoldiers, SOL, type Soldier, soldierById } from '../units/units.ts';
import {
  controlBusy,
  controlOn,
  heroPilot,
  inControlScope,
  playerDeputy,
  returnSeconds,
  takeControl,
  takeTroops,
} from './control-state.ts';

export interface ControlCmd {
  t: 'ctl';
  ids: { buildings?: BuildingId[]; units?: SoldierId[] } | 'all';
  ai: boolean;
}

export interface PilotCmd {
  t: 'heroPilot';
  on?: boolean;
  choose?: boolean;
}

export function pilotCheck({ on, choose }: PilotCmd): string {
  if (on === false && playerDeputy().army) return why('noControl');
  if (on !== undefined && typeof on !== 'boolean') return why('noChoice');
  if (choose !== undefined && typeof choose !== 'boolean') return why('noChoice');
  return on === undefined && choose === undefined ? why('noChoice') : '';
}

export function pilotApply(c: PilotCmd): void {
  const p = heroPilot();
  if (c.choose !== undefined) p.choose = c.choose;
  if (c.on === undefined || p.on === c.on) return;
  p.on = c.on;
  p.camp = -1;
  p.retreat = false;
  syncControl();
}

/** Changing one switch preserves takeovers still in scope under the other. */
export function syncControl(all = false): void {
  const held = playerDeputy().held;
  if (all) held.length = 0;
  else pruneReturned();
  for (const b of BLD) b.ai = b.alive && inControlScope(b.f, b.def);
  for (const s of SOL) s.ai = s.alive && inControlScope(s.f, s.def);
  for (const row of held) (row.slot < 0 ? BLD[row.id] : SOL[row.slot]).ai = false;
}

export function controlCheck({ ids, ai }: ControlCmd): string {
  if (!controlOn() || (ids === 'all' && !ai)) return why('noControl');
  if (ids === 'all') return '';
  if (!ids.buildings?.length && !ids.units?.length) return why('noControl');
  if (ids.buildings?.some((id) => !BLD[id]?.alive || !inControlScope(BLD[id].f, BLD[id].def))) return why('noControl');
  for (const id of ids.units ?? []) {
    const s = soldierById(id);
    if (!s?.alive || !inControlScope(s.f, s.def)) return why('noControl');
  }
  return '';
}

function setOwner(o: Building | Soldier, ai: boolean): void {
  if (ai) o.ai = true;
  else takeControl(o);
}

export function controlApply({ ids, ai }: ControlCmd): void {
  if (ids === 'all') {
    syncControl(true);
    return;
  }
  for (const id of ids.buildings ?? []) setOwner(BLD[id], ai);
  if (ids.units?.length) {
    const units = orderedSoldiers(ids.units);
    if (!ai) {
      uHalt(units, 'stop');
      takeTroops(units);
    } else for (const s of units) s.ai = true;
  }
  if (ai) pruneReturned();
}

type Timer = ReturnType<typeof playerDeputy>['held'][number];

function target(row: Timer): Building | Soldier | undefined {
  const o = row.slot < 0 ? BLD[row.id] : SOL[row.slot];
  return o?.alive && o.id === row.id && !o.ai && o.f === HUMAN && inControlScope(o.f, o.def) ? o : undefined;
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
