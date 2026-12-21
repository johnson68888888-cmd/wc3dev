// Under-attack alerts: hits throttled per map cell into alerts (minimap pings, sound, message, Space jump); no DOM.

import { BLD_RULES } from '../data/building-rules.ts';
import { ALERT } from '../data/event-fx.ts';
import { t } from '../i18n/t.ts';

export interface AlertPing {
  x: number;
  z: number;
  /** sim time the alert was raised */
  t: number;
}

const cellAt: Map<number, number> = new Map();
/** Live pings, oldest first; at most ALERT.max. */
const pings: AlertPing[] = [];

/** Throttle cell of a world position (ALERT.cell metres square). */
export function alertCell(x: number, z: number): number {
  return Math.floor(x / ALERT.cell) * ALERT.stride + Math.floor(z / ALERT.cell);
}

/** A hit at (x, z) at sim time `now`: true when it raises an alert (its cell was quiet for ALERT.gap seconds). */
export function alertHit(x: number, z: number, now: number): boolean {
  const cell = alertCell(x, z);
  const last = cellAt.get(cell);
  if (last !== undefined && now - last < ALERT.gap) return false;
  cellAt.set(cell, now);
  if (pings.length >= ALERT.max) pings.shift();
  pings.push({ x, z, t: now });
  return true;
}

/** Pings still pulsing at `now`, oldest first. */
export function alertPings(now: number): readonly AlertPing[] {
  while (pings.length && now - pings[0].t > ALERT.life) pings.shift();
  return pings;
}

/** The newest alert not older than ALERT.recent seconds, else null. */
export function newestAlert(now: number): AlertPing | null {
  const p = pings[pings.length - 1];
  return p && now - p.t <= ALERT.recent ? p : null;
}

/** Pulse of a ping: ring radius share 0..1 growing, repeating ALERT.pulse times a second. */
export function pingPhase(age: number): number {
  return (age * ALERT.pulse) % 1;
}

export function alertsReset(): void {
  cellAt.clear();
  pings.length = 0;
}

/** Message of a sawmill whose wood ran out: what happened and what to do with it. */
export function sawDryText(): string {
  return t`伐木场附近的树砍光了，可拆除返还 ${Math.round(BLD_RULES.refund * 100)}%`;
}
