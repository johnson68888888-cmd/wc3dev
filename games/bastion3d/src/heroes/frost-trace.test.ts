// Check the knight's animated edge in world space and isolate separate swings without a renderer.
import { Matrix4, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { FROST_WAKE as WAKE } from '../data/forge-art.ts';
import { FrostTrace } from './frost-trace.ts';

test('the sweep ends at the scaled sword tip and keeps the previous pose when the hand turns', () => {
  const history = new FrostTrace();
  const grip = new Matrix4()
    .makeRotationX(0.4)
    .scale(new Vector3(1.2, 1.2, 1.2))
    .setPosition(2, 1, 3);
  const tip = new Vector3(0, WAKE.tip, 0).applyMatrix4(grip);
  history.sample(grip, 0, true);
  grip.makeRotationZ(-1.38).setPosition(2.2, 0.65, 2.83);
  history.sample(grip, WAKE.gap * 0.25, true);
  const previous = history.recent(1);
  expect(previous.origin.clone().add(previous.axis).distanceTo(tip)).toBeCloseTo(0);
  const last = history.recent(0);
  expect(
    last.origin
      .clone()
      .add(last.axis)
      .distanceTo(new Vector3(0, WAKE.tip, 0).applyMatrix4(grip)),
  ).toBeCloseTo(0);
});

test('the cutting arc ages in seconds, stays bounded and resets after a gap, warp or disabled effect', () => {
  const history = new FrostTrace();
  const grip = new Matrix4();
  for (let i = 0; i < WAKE.samples * 2; i++) history.sample(grip, (i * WAKE.span) / WAKE.samples, true);
  expect(history.count).toBe(WAKE.samples);
  let now = history.recent(0).time;
  for (let i = 0; i < 6; i++) {
    now += WAKE.span / 4;
    history.sample(grip, now, true);
  }
  expect(now - history.recent(history.count - 1).time).toBeLessThanOrEqual(WAKE.span);
  expect(history.count).toBeGreaterThan(1);
  history.sample(grip, now + WAKE.gap * 1.1, true);
  now += WAKE.gap * 1.1;
  expect(history.count).toBe(1);
  history.sample(grip, now + WAKE.gap / 2, true);
  now += WAKE.gap / 2;
  history.sample(grip, now, true);
  expect(history.count).toBe(2);
  history.sample(grip.setPosition(WAKE.maxTravel * 2, 0, 0), now + WAKE.gap / 2, true);
  expect(history.count).toBe(1);
  history.sample(grip, now, false);
  expect(history.count).toBe(0);
});
