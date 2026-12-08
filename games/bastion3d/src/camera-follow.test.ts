// @vitest-environment happy-dom
// Follow mode: the look-at point eases to the target, ends on manual pan / no selection / camera jump, and the badge
// shows only while it is on.
import { h, render } from 'preact';
import { afterEach, beforeAll, expect, test } from 'vitest';
import { dragPanBy, followEnd, following, followStep, followToggle } from './camera-follow.ts';
import { DEFAULT_MAP } from './data/map.ts';
import { CAMERA } from './data/view.ts';
import { allocGrid, HALF } from './grid.ts';

beforeAll(() => allocGrid(DEFAULT_MAP));
afterEach(followEnd);
const cam = (): { tx: number; tz: number } => ({ tx: 0, tz: 0 });

test('off: the camera is left alone', () => {
  const c = cam();
  followStep(c, { x: 10, z: 10 }, 0.1, false);
  expect(c).toEqual({ tx: 0, tz: 0 });
});

test('on: eases toward the target by 1 - exp(-dt * ease), never past it', () => {
  followToggle();
  const c = cam();
  followStep(c, { x: 10, z: -20 }, 0.1, false);
  const k = 1 - Math.exp(-0.1 * CAMERA.followEase);
  expect(c.tx).toBeCloseTo(10 * k);
  expect(c.tz).toBeCloseTo(-20 * k);
  for (let i = 0; i < 300; i++) followStep(c, { x: 10, z: -20 }, 0.1, false);
  expect(c.tx).toBeCloseTo(10, 3);
  expect(c.tz).toBeCloseTo(-20, 3);
  expect(following.value).toBe(true);
});

test('a target outside the map is clamped to it', () => {
  followToggle();
  const c = { tx: HALF, tz: 0 };
  followStep(c, { x: HALF + 50, z: 0 }, 1, false);
  expect(c.tx).toBe(HALF);
});

test('manual pan ends follow without moving the camera', () => {
  followToggle();
  const c = cam();
  followStep(c, { x: 10, z: 10 }, 0.1, true);
  expect(following.value).toBe(false);
  expect(c).toEqual({ tx: 0, tz: 0 });
});

test('a manual drag pan ends follow', () => {
  followToggle();
  const c = cam();
  dragPanBy(c, 1, 2);
  expect(following.value).toBe(false);
  expect(c).toEqual({ tx: 1, tz: 2 });
});

test('an empty selection ends follow', () => {
  followToggle();
  followStep(cam(), null, 0.1, false);
  expect(following.value).toBe(false);
});

test('the key toggles', () => {
  followToggle();
  expect(following.value).toBe(true);
  followToggle();
  expect(following.value).toBe(false);
});

test('the 跟随 badge shows only while follow is on', async () => {
  const { FollowBadge } = await import('./hud/follow-badge.tsx');
  const root = document.createElement('div');
  const show = async (): Promise<string> => {
    render(h(FollowBadge, null), root);
    await Promise.resolve();
    return root.textContent ?? '';
  };
  expect(await show()).toBe('');
  followToggle();
  expect(await show()).toBe('跟随');
  followEnd();
  expect(await show()).toBe('');
});
