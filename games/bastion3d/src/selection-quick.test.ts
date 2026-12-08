// Quick select (hero, army, idle soldiers), the double tap and camera bookmarks: pure helpers over SOL, no DOM.
import { beforeEach, expect, test } from 'vitest';
import { BLD } from './buildings.ts';
import { BINDING_DEFAULTS } from './data/bindings.ts';
import { HUD } from './data/view.ts';
import { ZTYPE } from './data/zombies.ts';
import {
  armySoldiers,
  type CamPose,
  camMarkRecall,
  camMarkSave,
  camMarks,
  camMarksClear,
  doubleTap,
  idleSoldiers,
  nextIdle,
} from './selection-quick.ts';
import { freshGame, withHero } from './test-fixtures.ts';
import { uHalt, uOrder } from './unit-orders.ts';
import { SOL, uSpawn } from './units.ts';
import { zSpawn } from './zombies.ts';

beforeEach(() => {
  freshGame(true);
  camMarksClear();
});
const clearOthers = (): void => {
  for (const s of SOL) if (!s.def.hero) s.alive = false;
};

test('selectArmy takes every living soldier and the hero, never buildings or zombies', () => {
  const { hero } = withHero();
  clearOthers();
  const a = uSpawn('ranger', 0, 0);
  const b = uSpawn('ranger', 3, 0);
  const dead = uSpawn('ranger', 6, 0);
  dead.alive = false;
  const zi = zSpawn(ZTYPE.walker, 10, 10);
  expect(zi).toBeGreaterThanOrEqual(0);
  expect(BLD.some((x) => x.alive)).toBe(true);
  const army = armySoldiers();
  expect(new Set(army)).toEqual(new Set([a, b, hero]));
  expect(army.every((s) => SOL.includes(s))).toBe(true);
});

test('selectIdle skips soldiers that move, attack or hold a target, and the hero', () => {
  const { hero } = withHero();
  clearOthers();
  const idle = uSpawn('ranger', 0, 0);
  const mover = uSpawn('ranger', 4, 0);
  const attacker = uSpawn('ranger', 8, 0);
  const walker = uSpawn('ranger', 12, 0);
  uOrder([mover], 'move', 30, 30);
  uOrder([walker], 'attack', 40, 40);
  attacker.tid = 5 as never;
  uHalt([hero], 'stop');
  hero.tid = -1;
  hero.path = null;
  expect(idleSoldiers()).toEqual([idle]);
});

test('selectIdle cycles through idle soldiers in slot order and wraps', () => {
  clearOthers();
  const [a, b, c] = [uSpawn('ranger', 0, 0), uSpawn('ranger', 3, 0), uSpawn('ranger', 6, 0)];
  expect(nextIdle(undefined)).toBe(a);
  expect(nextIdle(a)).toBe(b);
  expect(nextIdle(b)).toBe(c);
  expect(nextIdle(c)).toBe(a);
  uOrder([b], 'move', 30, 30);
  expect(nextIdle(a)).toBe(c);
  uOrder([c], 'move', 30, 30);
  uHalt([c], 'stop');
  c.qn = 1;
  expect(idleSoldiers()).not.toContain(c);
  c.qn = 0;
  uHalt([b], 'stop');
  expect(idleSoldiers()).toContain(b);
  uOrder([a, b, c], 'move', 30, 30);
  expect(nextIdle(a)).toBeUndefined();
});

test('a second tap of the same key within the jump window is a double tap', () => {
  const last = { id: -1, t: 0 };
  expect(doubleTap(last, -2, 1000, HUD.groupJumpMs)).toBe(false);
  expect(doubleTap(last, -2, 1000 + HUD.groupJumpMs - 1, HUD.groupJumpMs)).toBe(true);
  expect(doubleTap(last, 3, 1000 + HUD.groupJumpMs, HUD.groupJumpMs)).toBe(false);
  expect(doubleTap(last, 3, 1000 + 3 * HUD.groupJumpMs, HUD.groupJumpMs)).toBe(false);
});

test('a camera bookmark restores the saved target, zoom and yaw; an empty one changes nothing', () => {
  const cam: CamPose = { tx: 10, tz: -20, tdist: 40, tyaw: 1.5 };
  camMarkSave(1, cam);
  Object.assign(cam, { tx: 0, tz: 0, tdist: 90, tyaw: 0 });
  expect(camMarkRecall(1, cam)).toBe(true);
  expect(cam).toEqual({ tx: 10, tz: -20, tdist: 40, tyaw: 1.5 });
  Object.assign(cam, { tx: 5 });
  expect(camMarkRecall(2, cam)).toBe(false);
  expect(cam.tx).toBe(5);
  expect(camMarks).toHaveLength(BINDING_DEFAULTS.camRecall.length);
  camMarkSave(9, cam);
  expect(camMarks.filter(Boolean)).toHaveLength(1);
});

test('the F-key bindings match: F1 hero, F2 / Ctrl+A army, F5–F8 bookmarks (Shift stores)', () => {
  expect(BINDING_DEFAULTS.selectHero).toEqual(['key:F1']);
  expect(BINDING_DEFAULTS.selectArmy).toEqual(['key:F2', 'key:Ctrl+KeyA']);
  expect(BINDING_DEFAULTS.camRecall).toHaveLength(camMarks.length);
});
