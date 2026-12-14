// Vitest: alert throttle per cell, newest alert, ping lifetime.
import { beforeEach, expect, test } from 'vitest';
import { BLD_RULES } from '../data/building-rules.ts';
import { ALERT } from '../data/event-fx.ts';
import { alertCell, alertHit, alertPings, alertsReset, newestAlert, pingPhase, sawDryText } from './alerts.ts';

beforeEach(alertsReset);

test('50 hits in one cell within 8 s raise one alert', () => {
  let raised = 0;
  for (let i = 0; i < 50; i++) if (alertHit(5 + (i % 5) * 0.1, 5, i * 0.15)) raised++;
  expect(raised).toBe(1);
  expect(alertPings(5)).toHaveLength(1);
});

test('hits in two cells raise two alerts', () => {
  expect(alertHit(5, 5, 0)).toBe(true);
  expect(alertHit(5 + ALERT.cell * 2, 5, 0.1)).toBe(true);
  expect(alertHit(5, 5, 0.2)).toBe(false);
  expect(alertPings(0.3)).toHaveLength(2);
});

test('a cell alerts again after the gap; negative coordinates get their own cells', () => {
  expect(alertHit(1, 1, 0)).toBe(true);
  expect(alertHit(1, 1, ALERT.gap - 0.1)).toBe(false);
  expect(alertHit(1, 1, ALERT.gap)).toBe(true);
  expect(alertCell(-1, -1)).not.toBe(alertCell(1, 1));
});

test('newest alert expires after ALERT.recent and pings after ALERT.life', () => {
  alertHit(1, 1, 0);
  alertHit(100, 100, 2);
  expect(newestAlert(3)).toMatchObject({ x: 100, z: 100 });
  expect(newestAlert(2 + ALERT.recent + 0.1)).toBeNull();
  expect(alertPings(ALERT.life + 0.5)).toHaveLength(1);
});

test('pulse phase repeats in 0..1', () => {
  expect(pingPhase(0)).toBe(0);
  expect(pingPhase(1 / ALERT.pulse / 2)).toBeCloseTo(0.5);
  expect(pingPhase(1 / ALERT.pulse)).toBeCloseTo(0);
});

test('the sawmill-dry message names the demolish refund from the rules', () => {
  expect(sawDryText()).toBe(`伐木场附近的树砍光了，可拆除返还 ${Math.round(BLD_RULES.refund * 100)}%`);
});
