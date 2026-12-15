// Quick select (hero, army, idle soldiers), the double tap: pure helpers over SOL, no DOM.
import { beforeEach, expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { BINDING_DEFAULTS } from '../data/bindings.ts';
import { HUD } from '../data/view.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { SUPPORT_F } from '../sim/faction.ts';
import { uHalt, uOrder } from '../units/unit-orders.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { zSpawn } from '../zombies/zombies.ts';
import { armySoldiers, doubleTap, idleSoldiers, nextIdle } from './selection-quick.ts';

test('army and idle selections exclude allied troops', () => {
  const ally = uSpawn('ranger', 5, 5, SUPPORT_F);
  expect(armySoldiers()).not.toContain(ally);
  expect(idleSoldiers()).not.toContain(ally);
});
beforeEach(() => {
  freshGame(true);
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

test('the F-key bindings match: F1 hero, F2 / Ctrl+A army', () => {
  expect(BINDING_DEFAULTS.selectHero).toEqual(['key:F1']);
  expect(BINDING_DEFAULTS.selectArmy).toEqual(['key:F2', 'key:Ctrl+KeyA']);
});
